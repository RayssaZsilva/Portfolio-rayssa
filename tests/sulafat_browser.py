"""Check playback of the permanent greeting without network access to generation."""
import os, hashlib, json
from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).resolve().parents[1]
cfg = json.loads((root/'backend/knowledge/voice.json').read_text())
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox','--disable-webgl'])
    page = browser.new_page()
    calls, files = [], []
    def block(route):
        calls.append(route.request.url)
        route.abort()
    page.route('**/api/**',block)
    page.on('response',lambda r:files.append(r) if r.url.endswith('.wav') else None)
    page.add_init_script("""window.plays=0; window.ends=0;
    const play=Audio.prototype.play
    Audio.prototype.play=function(){plays++; this.addEventListener('ended',()=>ends++);return play.call(this)}""")
    page.goto(os.getenv('BASE_URL','http://127.0.0.1:5194'),wait_until='domcontentloaded')
    page.get_by_role('button', name='Chat raIA — abrir conversa').click()
    page.get_by_text(cfg['greeting'],exact=True).wait_for()
    assert page.evaluate('plays')==0
    for i in (1,2):
        page.get_by_role('button',name='Ouvir resposta',exact=True).click()
        page.wait_for_function(f'ends==={i}',timeout=15000)
    assert len(files)==2 and not calls and files[0].url==files[1].url
    data=(root/'public/voice'/files[0].url.split('/')[-1]).read_bytes()
    assert all(file.body()==data for file in files)
    print('2 complete playbacks, 0 API calls, SHA256',hashlib.sha256(data).hexdigest())
    browser.close()
