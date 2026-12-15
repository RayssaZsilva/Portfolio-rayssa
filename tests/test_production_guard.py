import unittest
from unittest.mock import patch
from fastapi.testclient import TestClient
from backend import main
from backend.chat_guard import ChatGuard, MAX_BODY
from api.index import app


class GuardTests(unittest.TestCase):
    def test_limits(self):
        guard = ChatGuard(app, [], per_client=2, total=3)
        with patch("backend.chat_guard.monotonic", side_effect=[0, 1, 2, 3, 4, 60]):
            self.assertEqual([guard.accept(x) for x in "aaabca"], [True, True, False, True, False, True])
        client = TestClient(ChatGuard(app, [], per_client=0))
        for path in ["/chat", "/api/chat"]:
            result = client.post(path, json={"message": "Olá"})
            self.assertEqual(result.status_code, 429)
            self.assertEqual(result.headers["retry-after"], "60")

    def test_validation_and_cors(self):
        client = TestClient(app)
        for origin, status in [("https://example.invalid", 400), (main.origins[0], 200)]:
            res = client.options("/api/chat", headers={"Origin": origin, "Access-Control-Request-Method": "POST"})
            self.assertEqual(res.status_code, status)
        self.assertEqual(client.post("/api/chat", headers={"Sec-Fetch-Site":"cross-site",
                         "Origin":"https://example.invalid"}, json={"message":"Olá"}).status_code, 403)
        self.assertEqual(client.post("/chat", content="{}").status_code, 415)
        self.assertEqual(client.post("/chat", json={"message":"x"*MAX_BODY}).status_code, 413)
        for extra in [{"tools": ["invalid"]}, {"voice_mode": "false"},
                      {"history": [{"role":"assistant","content":"ok","projects":["a"*101]}]}]:
            res = client.post("/api/chat", json={"message":"conteúdo privado", **extra})
            self.assertEqual(res.status_code, 422)
            self.assertEqual(res.json(), {"detail": "invalid_request"})

    def test_recruiter_context(self):
        with patch.object(main, "GEMINI_API_KEY", "test"), patch.object(main, "get_client"), \
             patch.object(main, "get_github_projects", return_value=[]), \
             patch.object(main, "respond", return_value=("Teste", [])) as respond:
            for question, evidence in [
                ("Ela tem experiência profissional?", "Estagiária em Suporte de TI"),
                ("Tem certificação Power BI?", "Análise de Dados no Power BI"),
                ("Quais cursos de IA?", "IBM SkillsBuild"),
                ("Ela domina Node.js?", "Noções de Node.js"),
                ("Qual a formação?", "Universidade Guarulhos"),
            ]:
                result = TestClient(app).post("/api/chat", json={"message": question})
                self.assertEqual(result.status_code, 200)
                prompt = respond.call_args.args[3]
                self.assertIn(evidence, prompt)
                self.assertIn("nunca para comprovar fatos", prompt)
