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
    click("Chat raIA — abrir conversa")
    mic = "Ditar mensagem"
    assert not page.get_by_role("button", name="Ler novas respostas em voz alta").count()
    def check_center():
        offset = page.locator(".raia-start").evaluate("""button => {
          const a = button.getBoundingClientRect(), b = button.parentElement.getBoundingClientRect();
          return (a.left + a.right - b.left - b.right) / 2;
        }""")
        assert abs(offset) < 1
    check_center()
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
    page.locator(".raia-result strong").wait_for()
    assert "play" not in page.evaluate("events")
    click("Ouvir resposta")
    assert page.evaluate("audio.text") == "méd bóks organiza doses."
    assert page.get_by_text("MedBox organiza doses.", exact=True).is_visible()
    assert page.locator(".chatbot-message a[href*=example]").count() == 0
    assert page.locator(".raia-result strong").inner_text() == "MEDBOX 1.0"
    assert page.evaluate("[audio.pitch, audio.rate, audio.volume]") == [1.3, 0.95, 0.85]
    assert page.evaluate("audio.voice.name") == "Francisca Natural"
    page.evaluate("audio.onstart();audio.onboundary({charIndex:4})")
    state("speaking")
    click("Parar de falar")
    state("idle")
    field.fill("E o circuito?")
    click("Enviar mensagem")
    state("thinking")
    page.wait_for_timeout(150)
    requests[1].fulfill(json=payload)
    # A saudação Sulafat e as duas respostas têm controles próprios.
    expect(page.locator(".raia-read")).to_have_count(3)
    assert page.evaluate('events.filter(x=>x==="play").length') == 1
    click("Ouvir resposta")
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
    click("Parar de falar")
    assert page.evaluate("events.at(-1)") == "stop"
    click(mic)
    click("Fechar assistente")
    assert page.evaluate("events.at(-1)") == "abort"
    # Continuous mode shares the real chat history. Only browser APIs and HTTP are doubled.
    click("Chat raIA — abrir conversa")
    start = "Iniciar conversa por voz"
    end = "Encerrar conversa por voz"
    status = page.locator(".raia-voice-status")
    def listening():
        expect(status).to_have_text("Ouvindo você…")
        state("listening")
    def ask(text):
        with page.expect_request("**/api/chat") as request:
            page.evaluate("(text) => {window.previous = mic; mic.say(text, true); previous.onend()}", text)
        expect(status).to_have_text("Pensando…")
        state("thinking")
        assert request.value.post_data_json["voice_mode"] is True
        return request.value.post_data_json
    click(start)
    listening()
    assert page.evaluate("document.querySelector('.chatbot-window').scrollWidth <= document.querySelector('.chatbot-window').clientWidth")
    page.evaluate('mic.say("parcial",false)')
    assert len(requests) == 2
    assert ask("Explique o MedBox")["message"] == "Explique o MedBox"
    assert len(requests) == 3
    requests[2].fulfill(json=payload)
    page.get_by_role("button", name="Parar de falar").wait_for()
    page.evaluate("audio.onstart();previous.say('eco', true)")
    state("speaking")
    expect(status).to_have_text("Respondendo…")
    page.wait_for_timeout(700)
    assert page.evaluate("events.at(-1)") == "play" and len(requests) == 3
    page.evaluate("audio.onend()")
    listening()
    data = ask("E o circuito?")
    assert data["history"][-2]["content"] == "Explique o MedBox"
    assert data["history"][-1]["projects"] == ["MEDBOX 1.0"]
    requests[3].fulfill(json=payload)
    click("Parar de falar")
    listening()
    click("Pausar")
    page.evaluate("mic.say('ignorar',true); audio.onend()")
    page.wait_for_timeout(700)
    assert len(requests) == 4 and page.evaluate("events.at(-1)") == "abort"
    click("Retomar")
    listening()
    page.evaluate('mic.onerror({error:"network"})')
    expect(status).to_contain_text("Falha na conexão")
    click("Retomar")
    listening()
    ask("E a placa?")
    requests[4].abort()
    expect(status).to_contain_text("Conversa pausada")
    expect(field).to_be_editable()
    click("Retomar")
    listening()
    field.fill("Texto")
    expect(status).to_contain_text("Conversa pausada")
    click(end)
    expect(status).to_have_text("Microfone desativado.")
    check_center()
    click(start)
    listening()
    page.evaluate('mic.onerror({error:"not-allowed"})')
    expect(status).to_contain_text("Microfone bloqueado")
    click("Retomar")
    listening()
    page.evaluate("mic.onend()")
    expect(status).to_contain_text("Não ouvi")
    click("Retomar")
    listening()
    ask("Outra pergunta")
    click("Pausar")
    before = page.evaluate("events.length")
    requests[5].fulfill(json=payload)
    expect(page.get_by_role("button", name="Retomar")).to_be_enabled()
    state("idle")
    assert page.evaluate("events.length") == before
    click("Retomar")
    listening()
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    expect(page.get_by_role("button", name=start)).to_be_visible()
    assert page.evaluate("events.at(-1)") == "abort"
    click(start)
    listening()
    import io
    import wave
    with io.BytesIO() as stream:
        with wave.open(stream, "wb") as wav:
            wav.setparams((1, 2, 24000, 0, "NONE", ""))
            wav.writeframes(bytes(48000))
        data = stream.getvalue()
    tts = []
    page.route("**/api/tts", lambda route: tts.append(route))
    ask("Obrigado")
    requests[-1].fulfill(json={"response":"Obrigada pela visita!"})
    expect(status).to_have_text("Preparando resposta por voz...")
    page.wait_for_timeout(100)
    assert len(tts)==1
    tts[0].fulfill(body=data,content_type="audio/wav")
    expect(status).to_have_text("Respondendo…")
    state("speaking")
    page.evaluate("previous.say('eco', true)")
    listening()
    assert len(requests)==7
    ask("Tchau")
    requests[-1].fulfill(json={"response":"Até mais! Foi um prazer conversar com você."})
    expect(status).to_have_text("Preparando resposta por voz...")
    page.wait_for_timeout(100)
    assert len(tts)==2
    click("Fechar assistente")
    before = page.evaluate("events.length")
    tts[1].fulfill(body=data,content_type="audio/wav")
    page.wait_for_timeout(900)
    assert page.evaluate("events.length")==before
    print("PASS neural playback, microphone resume and cancellation")
    print("PASS continuous turns, history, interruptions, errors, typing, pagehide and close")
    assert not errors, errors
    print("PASS dictation, cancellation, opt-in, playback events, interruption, feedback prevention, denial")
    page.close()
    page = browser.new_page()
    page.add_init_script("""
      window.SpeechRecognition = window.webkitSpeechRecognition = undefined;
      Object.defineProperty(window,"speechSynthesis",{value:null});
    """)
    page.goto(url, wait_until="domcontentloaded")
    click("Chat raIA — abrir conversa")
    assert page.locator(".raia-mic,.raia-voice-toggle,.raia-start").count()==0
    assert page.get_by_role("textbox").is_editable()
    print("PASS text-only fallback")
    browser.close()
