"""Exercise the built WebGL scene without exposing test APIs in the app."""
import os
from playwright.sync_api import sync_playwright

with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader"])
    for mobile in (False, True):
        page = browser.new_page(viewport={"width": 390 if mobile else 1365, "height": 844},
                                is_mobile=mobile, has_touch=mobile)
        page.set_default_timeout(90000)
        page.add_init_script("""
          window.tracking = new Set();
          window.samples = 0;
          const listen = window.addEventListener;
          window.addEventListener = function(type, fn, opts) {
            if (type === 'pointermove' && opts?.capture && opts.signal) {
              tracking.add(fn);
              opts.signal.addEventListener('abort', () => tracking.delete(fn));
            }
            return listen.call(this, type, fn, opts);
          };
          const rect = HTMLCanvasElement.prototype.getBoundingClientRect;
          HTMLCanvasElement.prototype.getBoundingClientRect = function() {
            if (this.closest('.raia-stage')) samples++;
            return rect.call(this);
          };
        """)
        page.goto(os.environ["BASE_URL"], wait_until="domcontentloaded")
        home = page.locator(".avatar3d")
        page.locator(".avatar3d .raia-stage").scroll_into_view_if_needed()
        page.locator(".raia-hello").wait_for()
        if mobile:
            assert page.evaluate("tracking.size") == 0
            print("PASS touch device keeps autonomous animations")
        else:
            page.wait_for_function("tracking.size === 1")
            box = home.bounding_box()
            cx, cy = box["x"] + box["width"]/2, box["y"] + box["height"]/2
            for x, y in [(30,cy), (1340,cy), (cx,10), (cx,825)]:
                before = page.evaluate("samples")
                page.mouse.move(x, y)
                page.wait_for_function("n => samples > n", arg=before)
            assert home.bounding_box() == box
            page.evaluate("window.scrollTo({top:innerHeight*1.4,behavior:'instant'})")
            page.wait_for_function("tracking.size === 0")
            page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
            page.wait_for_function("tracking.size === 1")
            assert not page.get_by_role("dialog").count()
            print("PASS external mouse positions, fixed bounds, suspension and restart")
        page.close()
    browser.close()
