"""Run against a built portfolio with Chromium. Set AXE_PATH for WCAG checks."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

base = os.environ.get('BASE_URL', 'http://127.0.0.1:5197')
out = Path(os.environ.get('ARTIFACTS', 'work/ui/results'))
out.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium', args=['--no-sandbox','--disable-webgl'])
    for width in (360,390,768,1024,1440,1920):
        mobile = width <= 768
        page = browser.new_page(viewport={'width':width,'height':844 if mobile else 900},
                                reduced_motion='reduce',has_touch=mobile,is_mobile=mobile)
        errors = []
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(base,wait_until='networkidle')
        menu = page.locator('#primary-navigation')
        toggle = page.locator('.mobile-button')
        if mobile:
            toggle.press('Enter')
            page.keyboard.press('Tab')
            expect(menu.locator('button').first).to_be_focused()
            page.keyboard.press('Escape')
            expect(toggle).to_be_focused()
            toggle.tap()
        else:
            box = menu.bounding_box()
            assert abs(box['x']+box['width']/2-width/2)<1
        assert menu.locator('button').all_inner_texts()==['Início','Sobre','Tecnologias','Projetos','Contato']
        assert page.locator('.background span').first.evaluate("e=>getComputedStyle(e).animationName")=='none'
        with page.expect_download() as download:
            page.locator('.hero-buttons a[download]').evaluate('el=>el.click()')
        assert download.value.path().read_bytes()==Path('public/Curriculo_Rayssa_Cardoso_Portfolio.pdf').read_bytes()
        for i in (1,2,3,4,0):
            if mobile and not menu.is_visible():
                toggle.tap()
            item=menu.locator('button').nth(i)
            item.tap() if mobile else item.press('Enter')
            expect(item).to_have_attribute('aria-current','location')
            if mobile:
                expect(menu).to_be_hidden()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            if i==1:
                page.wait_for_timeout(950)
                assert page.locator('.about-portrait').evaluate('e=>e.complete && e.naturalWidth>0')
                assert page.locator('.about-card h2').bounding_box()['y']>76
                page.screenshot(path=out/f'about-{width}.jpg')
        page.evaluate("document.getElementById('habilidades').scrollIntoView()")
        expect(menu.locator('button').nth(2)).to_have_attribute('aria-current','location')
        if os.getenv('AXE_PATH') and width in (390,1440):
            page.add_script_tag(path=os.environ['AXE_PATH'])
            issues=page.evaluate("""async()=> (await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})).violations.map(v=>[v.id,v.nodes.slice(0,3).map(n=>n.target)])""")
            print('axe',width,issues,flush=True)
            assert not issues
        assert not errors,errors
        print('PASS',width,flush=True)
        page.close()
    browser.close()
