"""Run against a built site with WebGL enabled and BASE_URL set."""
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

out = Path(os.getenv("ARTIFACTS", "work/access"))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader"])
    for mobile, width in [(True, 390), (False, 1365)]:
        if os.getenv("WIDTH") and width != int(os.environ["WIDTH"]):
            continue
        page = browser.new_page(viewport={"width": width, "height": 844},
                                has_touch=mobile, is_mobile=mobile,
                                reduced_motion="reduce" if mobile else "no-preference")
        page.set_default_timeout(90000)
        page.add_init_script("""window.sounds = 0;
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(t,opts) {
            return original.call(this,t,t==="webgl2"?{...opts,preserveDrawingBuffer:true}:opts)
          };
          if(window.speechSynthesis) speechSynthesis.speak = () => sounds++;""")
        page.goto(os.environ["BASE_URL"], wait_until="domcontentloaded")
        bubble = page.locator(".raia-hello")
        home = page.locator(".avatar3d")
        launcher = page.locator(".chatbot-button")
        stage = page.locator(".raia-stage")
        dialog = page.get_by_role("dialog")
        bubble.wait_for()
        home.scroll_into_view_if_needed()
        def hidden(value):
            expect(launcher).to_have_attribute("aria-hidden", str(value).lower(), timeout=30000)
            assert launcher.evaluate("e => e.inert") == value
        hidden(True)
        assert not dialog.count() and page.evaluate("sounds") == 0
        assert bubble.inner_text() == "Oi! Sou a raIA. Vamos conversar?"
        assert page.locator(".avatar3d canvas").evaluate("e => getComputedStyle(e).cursor") == "pointer"
        assert bubble.evaluate("""e => {
            const b=e.getBoundingClientRect(), a=e.parentElement.getBoundingClientRect();
            return b.bottom < a.top+a.height*.2 &&
              [...document.querySelectorAll('.calendar-card,.hero-social,.hero-buttons')].every(el=>{
                const c=el.getBoundingClientRect();
                return b.right<=c.left || b.left>=c.right || b.top>=c.bottom || b.bottom<=c.top
              });
        }""")
        page.wait_for_timeout(5500)
        page.screenshot(path=str(out / f"home-{width}.png"), timeout=90000)
        if mobile:
            bubble.tap()
        else:
            bubble.click()
        dialog.wait_for()
        page.locator(".chatbot-close").press("Escape")
        page.wait_for_function("document.activeElement?.classList.contains('raia-stage')")
        if mobile:
            stage.tap()
        else:
            stage.press("Enter")
        dialog.wait_for()
        page.locator(".chatbot-close").click()
        bubble.wait_for()
        def scroll(ratio):
            home.evaluate("""(e,r) => {const b=e.getBoundingClientRect();
              window.scrollBy({top:b.bottom-76-r*b.height,behavior:'instant'})}""", ratio)
            page.wait_for_timeout(400)
        scroll(.23)
        hidden(True)
        scroll(0)
        hidden(False)
        scroll(.23)
        hidden(False)
        scroll(.65)
        hidden(True)
        # A compact About card can fit alongside part of the avatar.
        # Scroll past the entire home slot before expecting the launcher.
        page.locator("#sobre").evaluate("e => e.scrollIntoView({block:'start',behavior:'instant'})")
        assert home.evaluate("e => e.getBoundingClientRect().bottom <= 100")
        hidden(False)
        launcher.click()
        dialog.wait_for()
        assert page.evaluate("sounds") == 0
        print("PASS", width, "access, layout, focus, scroll thresholds, no autoplay", flush=True)
        page.close()
    browser.close()
