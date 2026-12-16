"""Run against the Vite development server. No Google calls or microphone capture."""
import io
import os
import wave
from playwright.sync_api import sync_playwright

with io.BytesIO() as stream:
    with wave.open(stream, 'wb') as audio:
        audio.setparams((1,2,24000,0,'NONE',''))
        audio.writeframes(bytes(9600))
    clip = stream.getvalue()

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox","--disable-webgl"])
    for width in [390,1366]:
        page = browser.new_page(viewport=dict(width=width,height=800),is_mobile=width<500,has_touch=width<500)
        calls = []
        def route(r):
            calls.append(r.request.post_data_json["text"])
            if len(calls)>2:
                r.fulfill(status=429,headers={"Retry-After":"60"})
            else:
                r.fulfill(body=clip,content_type="audio/wav")
        page.route("**/api/tts",route)
        page.route("**/voice/test.wav",lambda r:r.fulfill(body=clip,content_type="audio/wav"))
        url = os.getenv("BASE_URL","http://127.0.0.1:5193")
        def load():
            page.goto(url+"/src/voice/text.js")
            page.evaluate("""async () => {
                window.n=await import('/src/voice/neural.js')
                window.c=(await import('/backend/knowledge/voice.json?import')).default
                window.get=i=>n.clipFor(c.library[i],'',new AbortController().signal).then(b=>b.size)
            }""")
        load()
        assert page.evaluate("get(0)") == len(clip)
        assert page.evaluate("get(0)") == len(clip)
        assert len(calls)==1
        load()
        assert page.evaluate("get(0)") == len(clip)
        assert len(calls)==1
        assert page.evaluate("Promise.all([get(1),get(1)])")==[len(clip)]*2
        assert len(calls)==2
        page.evaluate("""async () => {
            const manifest=(await import('/backend/knowledge/recordings.json?import')).default
            manifest[await n.audioKey(c.library[2])]='/voice/test.wav'
            await get(2)
        }""")
        assert len(calls)==2
        assert page.evaluate("""async () => {
            window.events=[]
            const read=i=>n.readAudio({read(){events.push('fallback')}}, c.library[i], '', {
                start(){events.push('start')},done(){events.push('done')}
            })
            read(0)()
            read(3)
            window.readClip=read
            return true
        }""")
        page.wait_for_function("events.length===1")
        assert page.evaluate("events")==["fallback"]
        page.mouse.click(10,10)
        page.evaluate("readClip(0);true")
        page.wait_for_function("events.includes('done')", timeout=4000)
        assert page.evaluate("events")==["fallback","start","done"]
        assert page.evaluate("get(2)")==len(clip)
        assert len(calls)==3
        page.evaluate("c.version+='next'")
        assert page.evaluate("get(0).catch(()=>0)")==0
        assert len(calls)==3
        page.evaluate("n.clearAudio()")
        print(width, page.evaluate("n.metrics"))
        page.close()
    browser.close()
