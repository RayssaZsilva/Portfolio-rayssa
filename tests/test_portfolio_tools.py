"""Run with backend/venv/bin/python tests/test_portfolio_tools.py."""
import sys
import unittest
from pathlib import Path
from unittest.mock import Mock
from google.genai import types

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "backend"))
from portfolio_tools import execute, respond


def response(*parts):
    return types.GenerateContentResponse(candidates=[types.Candidate(
        content=types.Content(role="model", parts=list(parts)))])


class PortfolioTools(unittest.TestCase):
    def test_round_trip(self):
        client = Mock()
        generate = client.models.generate_content
        generate.side_effect = [
            response(*[types.Part.from_function_call(name=name, args=args) for name, args in [
                ("consultar_projeto", {"titulo": "Achô"}),
                ("mostrar_competencias", {}),
                ("oferecer_curriculo", {}),
                ("mostrar_secao", {"secao": "contato"}),
            ]]),
            response(types.Part.from_text(text="Conheça o Achô.")),
        ]
        text, actions = respond(client, "mock", [], "")
        self.assertEqual(text, "Conheça o Achô.")
        self.assertEqual(actions, [{"project": "Achô"}, {"section": "habilidades"},
                                   {"download": "cv"}, {"section": "contato"}])
        results = generate.call_args.kwargs["contents"][-1].parts
        self.assertIn("React", results[0].function_response.response["result"]["tecnologias"])
        config = generate.call_args.kwargs["config"]
        self.assertEqual(config.tools, generate.call_args_list[0].kwargs["config"].tools)
        self.assertEqual(config.tool_config.function_calling_config.mode, "NONE")
        self.assertEqual(generate.call_args.kwargs["contents"][-1].role, "user")

    def test_project_question(self):
        client = Mock()
        generate = client.models.generate_content
        question = types.Content(role="user", parts=[
            types.Part.from_text(text="Quais projetos ela desenvolveu?")])
        call = types.Part.from_function_call(name="mostrar_secao", args={"secao": "projetos"})
        call.function_call.id = "call-1"
        call.thought_signature = b"signature"
        generate.side_effect = [response(call), response(types.Part.from_text(text="Achô"))]
        _, actions = respond(client, "mock", [question], "")
        self.assertEqual(actions, [{"section": "projetos"}])
        turns = generate.call_args.kwargs["contents"]
        self.assertEqual([t.role for t in turns], ["user", "model", "user"])
        self.assertEqual(turns[1].parts[0].thought_signature, b"signature")
        result = turns[2].parts[0].function_response
        self.assertEqual(result.id, "call-1")
        self.assertEqual([p["titulo"] for p in result.response["result"]["projetos"]],
                         ["rAI", "Achô", "TopUm", "Izipis"])

    def test_invalid_parameters(self):
        for name, args in [("executar", {}), ("mostrar_secao", {"secao": "//outro"}),
                           ("consultar_projeto", {}), ("consultar_projeto", {"titulo": []}),
                           ("oferecer_curriculo", {"path": "../.env"}),
                           ("mostrar_competencias", {"extra": 1})]:
            with self.assertRaises(ValueError):
                execute(name, args)

    def test_general_reply(self):
        client = Mock()
        client.models.generate_content.return_value = response(types.Part.from_text(text="Olá!"))
        self.assertEqual(respond(client, "mock", [], ""), ("Olá!", []))


if __name__ == "__main__":
    unittest.main()
