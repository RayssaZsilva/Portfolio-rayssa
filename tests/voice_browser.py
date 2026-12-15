"""Exercise voice events with browser doubles; no audio or network provider required."""
import os
from playwright.sync_api import sync_playwright, expect

url = os.getenv("BASE_URL", "http://127.0.0.1:5176")
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/chromium",
                                args=["--no-sandbox", "--disable-webgl"])
    page = browser.new_page(viewport={"width": 320, "height": 740}, reduced_motion="reduce")
    page.set_default_timeout(9500)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
    window.events = [];
    window.SpeechRecognition = class {
      start() { window.mic = this; events.push("listen"); this.onstart(); }
      abort() { events.push("abort"); this.onend(); }
      say(transcript, isFinal) {
        this.onresult({results:[Object.assign([{transcript}],{isFinal})]});
        if (isFinal) this.onend();
      }
    };
    window.SpeechSynthesisUtterance = class {constructor(text){ this.text = text }};
    Object.defineProperty(window, 'speechSynthesis', {value:{
      getVoices:()=>[{name:"English",lang:"en-US"},{name:"Maria",lang:"pt-PT"},
                    {name:"Francisca Natural",lang:"pt-BR"}],
      speak(u){window.audio = u;events.push("play");},
      cancel(){events.push("stop");window.audio?.onerror();}
    }});
    """)
    requests = []
    page.route("**/api/chat", lambda route: requests.append(route))
    page.goto(url, wait_until="domcontentloaded")
    def click(label):
        page.get_by_role("button", name=label, exact=True).last.click()
    def state(value):
        page.wait_for_selector('[data-state="' + value + '"]', state="attached")
    click("Abrir chat")
    mic = "Ditar mensagem"
    toggle = "Ler novas respostas em voz alta"
    field = page.get_by_role("textbox")
    field.fill("Conte")
    click(mic)
    state("listening")
    assert page.evaluate('mic.lang') == 'pt-BR'
    page.evaluate('mic.say("algo",false)')
    expect(field).to_have_value("Conte algo")
    click("Cancelar ditado")
    page.evaluate('mic.say("texto tardio",true)')
    assert field.input_value() == "Conte"
    click(mic)
    page.evaluate('mic.say("sobre o MedBox",true)')
    expect(field).to_have_value("Conte sobre o MedBox")
    assert not requests
    click("Enviar mensagem")
    state("thinking")
    payload = {"response":"**MedBox** [organiza doses](https://example.org).",
               "actions":[{"project":"MEDBOX 1.0"}]}
    requests[0].fulfill(json=payload)
    page.locator(".rai-result strong").wait_for()
    assert "play" not in page.evaluate("events")
    click("Ouvir resposta")
    assert page.evaluate("audio.text") == "méd bóks organiza doses."
    assert page.get_by_text("MedBox organiza doses.", exact=True).is_visible()
    assert page.locator(".rai-result strong").inner_text() == "MEDBOX 1.0"
    assert page.evaluate("[audio.pitch, audio.rate, audio.volume]") == [1.3, 0.95, 0.85]
    assert page.evaluate("audio.voice.name") == "Francisca Natural"
    page.evaluate("audio.onstart();audio.onboundary({charIndex:4})")
    state("speaking")
    click("Interromper fala")
    state("idle")
    click(toggle)
    field.fill("E o circuito?")
    click("Enviar mensagem")
    state("thinking")
    page.wait_for_timeout(150)
    requests[1].fulfill(json=payload)
    page.wait_for_function('events.filter(x=>x==="play").length===2')
    state("idle")
    page.evaluate("audio.onstart()")
    state("speaking")
    page.evaluate("audio.onpause()")
    state("idle")
    page.evaluate("audio.onresume()")
    state("speaking")
    page.evaluate("audio.onend()")
    state("idle")
    click("Ouvir resposta")
    page.evaluate("audio.onstart()")
    click(mic)
    assert page.evaluate("events.slice(-2)") == ["stop", "listen"]
    page.evaluate('audio.onend()')
    state("listening")
    page.evaluate('mic.onerror({error:"not-allowed"})')
    page.get_by_text("Microfone bloqueado.", exact=False).wait_for()
    assert field.is_editable()
    click("Ouvir resposta")
    click(toggle)
    assert page.evaluate("events.at(-1)") == "stop"
    click(mic)
    click("Fechar assistente")
    assert page.evaluate("events.at(-1)") == "abort"
    assert not errors, errors
    print("PASS dictation, cancellation, opt-in, playback events, interruption, feedback prevention, denial")
    page.close()
    page = browser.new_page()
    page.add_init_script("""
      window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
      Object.defineProperty(window,"speechSynthesis",{value:null});
    """)
    page.goto(url, wait_until="domcontentloaded")
    click("Abrir chat")
    assert page.locator(".rai-mic,.rai-voice-toggle").count()==0
    assert page.get_by_role("textbox").is_editable()
    print("PASS text-only fallback")
    browser.close()
