"""Point BASE_URL at a local frontend with a real backend running without GEMINI_API_KEY."""
import os
from playwright.sync_api import sync_playwright
from time import monotonic
with sync_playwright() as engine:
    browser=engine.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-webgl'])
    page=browser.new_page(viewport={'width':390,'height':844},reduced_motion='reduce')
    page.goto(os.getenv('BASE_URL', 'http://localhost:5174'),wait_until='domcontentloaded')
    page.get_by_role('button',name='Chat raIA — abrir conversa',exact=True).click()
    box=page.get_by_role('textbox')
    box.fill('Quero conhecer os projetos')
    with page.expect_response('**/api/chat') as result:
        box.press('Enter')
    assert result.value.status==503
    alert=page.get_by_role('alert').last
    alert.wait_for()
    print(alert.inner_text(),flush=True)
    assert box.is_enabled() and box.input_value()=='Quero conhecer os projetos'
    pending=[]
    page.route('**/api/chat',lambda r:pending.append(r))
    start=monotonic()
    box.press('Enter')
    page.get_by_text('A resposta demorou demais.',exact=False).wait_for(timeout=41000)
    assert box.is_enabled() and box.input_value()=='Quero conhecer os projetos'
    assert page.locator(".chatbot-message.user").count()==1
    assert pending[0].request.post_data_json['history']==[]
    assert page.locator('.chatbot-typing').count()==0
    print('Deadline',round(monotonic()-start,1),'seconds; input restored')
    pending[0].abort()
    page.unroute_all(behavior="wait")
    browser.close()
