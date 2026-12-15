"""Run from the repository root with backend/venv/bin/python -m unittest discover -s tests -p test_chat_routes.py."""
import unittest
from unittest.mock import patch

from fastapi.testclient import TestClient

from api.index import app
from backend import main


class ChatRoutes(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_missing_configuration(self):
        with patch.object(main, "GEMINI_API_KEY", ""):
            for prefix in ("", "/api"):
                health = self.client.get(prefix + "/health")
                self.assertEqual(health.status_code, 200)
                self.assertFalse(health.json()["gemini_configured"])
                result = self.client.post(prefix + "/chat", json={"message": "Olá", "history": []})
                self.assertEqual(result.status_code, 503)
                self.assertEqual(result.json(), {"detail": "missing_configuration"})

    def test_validation_before_provider(self):
        for payload, status in [({"message": " "}, 400), ({"message": "a" * 4001}, 422),
                                ({"message": "Olá", "history": [{"role": "invalid"}]}, 422)]:
            self.assertEqual(self.client.post("/api/chat", json=payload).status_code, status)

    def test_orphaned_questions_are_not_replayed(self):
        request = main.ChatRequest(message="Quais projetos ela desenvolveu?", history=[
            {"role": "model", "content": "Resposta antiga"},
            {"role": "user", "content": "Olá"},
            {"role": "assistant", "content": "Oi"},
            {"role": "user", "content": "Quais projetos ela desenvolveu?"},
        ])
        turns = main.build_history(request)
        self.assertEqual([turn.role for turn in turns], ["user", "model", "user"])
        self.assertEqual([turn.parts[0].text for turn in turns], ["Olá", "Oi", request.message])
