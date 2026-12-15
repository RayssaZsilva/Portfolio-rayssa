"""Verify the one-time transition from the original localStorage key."""
import os
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as engine:
    browser = engine.chromium.launch(executable_path="/usr/bin/chromium",
                                     args=["--no-sandbox", "--disable-webgl"])
    page = browser.new_page()
    page.goto(os.getenv("BASE_URL", "http://localhost:5173"))
    page.evaluate("""() => {
        localStorage.removeItem("raia-chat-v2");
        localStorage.setItem("rai-chat-v2", JSON.stringify([
          {sender:"user",text:"Quem é você?"},
          {sender:"bot",text:"Sou a rAI.",actions:[{project:"rAI"}]}
        ]));
    }""")
    for _ in range(2):
        page.reload()
        page.get_by_role("button", name="Chat raIA — abrir conversa", exact=True).click()
        expect(page.locator(".raia-result strong")).to_have_text("raIA")
        expect(page.get_by_text("Sou a raIA.", exact=True)).to_be_visible()
        assert page.evaluate('localStorage.getItem("rai-chat-v2")') is None
        turns = page.evaluate('JSON.parse(localStorage.getItem("raia-chat-v2"))')
        assert len(turns) == 2 and turns[0]["text"] == "Quem é você?"
        assert turns[1]["actions"] == [{"project": "raIA"}]
    browser.close()
    print("PASS migrated conversation and project card, reload without duplication")
