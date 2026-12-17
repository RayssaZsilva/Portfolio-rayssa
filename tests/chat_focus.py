"""Escape must still reach the dialog after the submit control disappears."""
import os
from playwright.sync_api import expect, sync_playwright

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path="/usr/bin/chromium",
                                 args=["--disable-webgl", "--no-sandbox"])
    for method in ("Enter", "button", "suggestion"):
        page = browser.new_page(reduced_motion="reduce")
        page.route("**/api/chat", lambda route: route.fulfill(json={"response": "Resposta de teste."}))
        page.goto(os.getenv("BASE_URL", "http://localhost:5173"))
        launcher = page.get_by_role("button", name="Chat raIA — abrir conversa")
        launcher.click()
        if method == "suggestion":
            page.locator(".raia-suggestions button").first.click()
        else:
            field = page.get_by_role("textbox")
            field.fill("Teste de foco")
            if method == "Enter":
                field.press("Enter")
            else:
                page.get_by_role("button", name="Enviar mensagem").click()
        page.get_by_text("Resposta de teste.", exact=True).wait_for()
        page.keyboard.press("Escape")
        expect(page.get_by_role("dialog")).to_have_count(0)
        expect(launcher).to_be_focused()
        page.close()
        print("PASS", method, flush=True)
    browser.close()
