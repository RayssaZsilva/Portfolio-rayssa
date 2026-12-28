import json
import unittest
from unittest.mock import patch

from backend import main
from backend.project_catalog import scope, records, mentions, PROJECTS, TITLES
from backend.portfolio_tools import execute, declarations


class ProjectQueries(unittest.TestCase):
    def test_assistant_identity_and_legacy_cards(self):
        for name in ("raIA", "RAIA", "raia", "rAI"):
            self.assertEqual(scope(f"Como funciona a {name}?", []), ["raIA"])
            self.assertEqual(scope(f"{name}, explique o MedBox", []), ["MEDBOX 1.0"])
            action, _ = execute("consultar_projeto", {"titulo": name}, ["raIA"])
            self.assertEqual(action, {"project": "raIA"})
        old = main.HistoryMessage(role="assistant", content="Aqui está.", projects=["rAI"])
        self.assertEqual(scope("E as tecnologias?", [old]), ["raIA"])

    def test_medbox(self):
        for name in ("MEDBOX", "Med Box", "MedBox-3D", "medbox 1.0"):
            titles = scope(f"raIA, explique o {name}", [])
            self.assertEqual(titles, ["MEDBOX 1.0"])
            action, data = execute("consultar_projeto", {"titulo": name}, titles)
            self.assertEqual(action, {"project": "MEDBOX 1.0"})
            self.assertIn("medicamentos", data["descricao"])
            self.assertIn("ESP32", data["tecnologias"])
            self.assertEqual(len(data["versoes"]), 3)
            self.assertIn("validação física", data["status"])

    def test_backend_excludes_unrelated_records(self):
        titles = scope("Para que serve o MedBox?", [])
        with patch.object(main, "get_github_projects", return_value=[
            {"github": "https://github.com/RayssaZsilva/MedBox-3D", "linguagem": "TypeScript"},
            {"github": "https://github.com/OutraPessoa/MedBox-3D", "linguagem": "Outra"},
        ]):
            raw = main.get_knowledge_context(titles)
        self.assertNotIn("Izipis", raw + main.RAYSSA_CONTEXT)
        project, = json.loads(raw)["projetos_verificados"]
        self.assertEqual(project["github"]["linguagem"], "TypeScript")
        choices = next(d for d in declarations(titles) if d.name == "consultar_projeto")
        self.assertEqual(choices.parameters.properties["titulo"].enum, titles)
        with self.assertRaises(ValueError):
            execute("consultar_projeto", {"titulo": "Izipis"}, titles)
        _, data = execute("mostrar_secao", {"secao": "projetos"}, titles)
        self.assertEqual([p["titulo"] for p in data["projetos"]], titles)
        self.assertIn("descricao", records(titles, [])[0])

    def test_context_and_switch(self):
        history = [
            main.HistoryMessage(role="user", content="Quero conhecer o MedBox"),
            main.HistoryMessage(role="assistant", content="Organiza medicamentos.",
                                projects=["MEDBOX 1.0", "inválido"]),
        ]
        for prompt in ("E quais tecnologias ele usa?", "Tem link?", "Já foi montado?"):
            self.assertEqual(scope(prompt, history), ["MEDBOX 1.0"])
        self.assertEqual(scope("Agora o Izips", history), ["Izipis"])
        self.assertEqual(scope("Compare MedBox e Izipis", history), ["MEDBOX 1.0", "Izipis"])
        self.assertIsNone(scope("Quais projetos ela desenvolveu?", history))
        self.assertIsNone(scope("Qual é a formação da Rayssa?", history))
        request = main.ChatRequest(message="E o Achô?", history=history)
        self.assertEqual(len(main.build_history(request, ["Achô"])), 1)

    def test_categories(self):
        self.assertEqual(scope("Quais projetos acadêmicos?", []), ["Izipis", "MEDBOX 1.0"])
        self.assertEqual(scope("Como funciona o organizador de medicamentos?", []), ["MEDBOX 1.0"])
        self.assertEqual(scope("Projetos de hardware", []), ["MEDBOX 1.0"])
        self.assertIn("Achô", scope("Aplicações web", []))
        self.assertEqual(mentions("Acho que gostei do MedBox"), ["MEDBOX 1.0"])
        self.assertEqual(mentions("TopUm e TopiUM"), ["TopUm", "TopiUM"])
        self.assertEqual(len(TITLES), len(set(TITLES)))
        self.assertEqual(sum(bool(p.get("vitrine")) for p in PROJECTS), 7)
        self.assertEqual([p["titulo"] for p in PROJECTS if p.get("vitrine")][:4],
                         ["raIA", "Maison Aura", "Pata & Co.", "Amora"])
        for title in ("Maison Aura", "Pata & Co.", "Amora"):
            self.assertEqual(scope("Explique o projeto " + title, []), [title])
        for p in PROJECTS:
            self.assertTrue(p["fontes"])
            self.assertEqual(mentions(p["titulo"]), [p["titulo"]])
