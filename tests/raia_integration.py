"""Run with BASE_URL pointing at Vite or a built portfolio. Gemini is mocked."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path="/usr/bin/chromium",
        args=["--no-sandbox", "--enable-unsafe-swiftshader"])
    page = browser.new_page(viewport={"width": 390, "height": 844})
    page.set_default_timeout(90000)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    pending = []
    page.route("**/api/chat", lambda route: pending.append(route))
    page.goto(os.getenv("BASE_URL", "http://localhost:5174"), wait_until="domcontentloaded")
    page.locator(".avatar3d canvas").scroll_into_view_if_needed()
    page.wait_for_selector(".raia-hello", state="attached")
    assert page.locator(".raia-hello").text_content() == "Oi! Sou a raIA. Vamos conversar?"
    assert page.locator(".calendar-card-time").text_content().count(":") == 1
    assert page.locator(".calendar-card-date").text_content().strip()
    page.evaluate("""() => {
      window.originalCanvas = document.querySelector('.avatar3d canvas');
      window.states = [];
      const stage = document.querySelector('.raia-stage');
      new MutationObserver(() => states.push(stage.dataset.state)).observe(stage,{attributes:true});
    }""")
    page.locator('.chatbot-button[aria-hidden="true"]').wait_for(state="attached")
    print("PASS greeting, date and clock", flush=True)
    page.locator(".avatar3d canvas").click()
    page.locator(".raia-dock canvas").wait_for()
    assert page.evaluate("originalCanvas === document.querySelector('.raia-dock canvas')")
    page.get_by_role("textbox").fill("Mostre seu trabalho com hospedagens e seu CV")
    page.get_by_role("textbox").press("Enter")
    page.wait_for_selector('[data-state="thinking"]')
    page.wait_for_timeout(4300)
    assert page.locator(".raia-stage").get_attribute("data-state") == "thinking"
    pending[0].fulfill(json={"response": "Veja o Achô e meu currículo.",
        "actions": [{"download": "cv"}, {"project": "Achô"}, {"section": "habilidades"},
                    {"section": "https://invalid.example"}]})
    page.locator(".raia-result strong").wait_for()
    assert page.locator(".raia-result strong").inner_text() == "Achô"
    assert not page.locator('a[href*="invalid.example"]').count()
    with page.expect_download() as download:
        page.locator(".chatbot-message a[download]").click()
    assert download.value.path().read_bytes() == Path("public/Curriculo_Rayssa_Cardoso_Portfolio.pdf").read_bytes()
    page.wait_for_function("states.includes('happy')")
    assert {"listening", "thinking", "speaking", "happy"} <= set(page.evaluate("states"))
    print("PASS single canvas, chat, actions, states, PDF", flush=True)
    page.locator('.raia-result a[href="#habilidades"]').click()
    page.wait_for_url("**/#habilidades")
    page.locator(".avatar3d canvas").wait_for()
    assert not errors, errors
    print("PASS navigation, chat closes and avatar returns")
    browser.close()
