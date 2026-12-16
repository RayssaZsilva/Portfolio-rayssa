"""Verified project records and conversation-local retrieval. No shared chat state."""
import json
import re
import unicodedata
from pathlib import Path

PROJECTS = json.loads((Path(__file__).parent / "knowledge/projects.json").read_text())
BY_TITLE = {p["titulo"]: p for p in PROJECTS}
TITLES = list(BY_TITLE)


def normalize(text):
    folded = unicodedata.normalize("NFKD", text.casefold())
    return " ".join(re.findall(r"[a-z0-9]+", "".join(
        ch for ch in folded if not unicodedata.combining(ch))))


ALIASES = {normalize(alias): p["titulo"] for p in PROJECTS
           for alias in [p["titulo"], *p["aliases"]]}


# Old clients may send project titles from cached cards.
LEGACY_TITLE = "rAI"
ALIASES[normalize(LEGACY_TITLE)] = "raIA"


def mentions(text):
    # Preserve boundaries: "TopUm" and "TopiUM" are different labels.
    query = re.sub(r"\brai\b", "raia", normalize(text))  # Legacy chat history
    query = re.sub(r"\bacho (que|interessante|legal|melhor)\b", "", query)
    matches = []
    for alias, title in ALIASES.items():
        match = re.search(r"\b" + re.escape(alias) + r"\b", query)
        if match:
            matches.append((match.start(), title))
    names = list(dict.fromkeys(t for _, t in sorted(matches)))
    # A greeting to the assistant is not a request about the chatbot.
    if re.match(r"^(?:oi |ola )?raia\b", query) and len(query.split()) > 1 and not query.startswith("raia 3d"):
        names = [name for name in names if name != "raIA"]
    return names


def scope(message, history):
    """Resolve explicit titles first. Gemini handles free-form intents within the scope."""
    names = mentions(message)
    if names:
        return names
    query = normalize(message)
    # Specific descriptions can identify an entry even without its proper name.
    descriptions = {
        "MEDBOX 1.0": r"(organizador|caixa|lembrete|prototipo) (de |para )?(medicamentos|remedios)",
        "Achô": r"(busca|pesquisa) de (hoteis|hospedagens)",
        "Izipis": r"(pdv|ponto de venda) (de|para) (mercados?|minimercados?)",
    }
    matches = [title for title, pattern in descriptions.items() if re.search(pattern, query)]
    if matches:
        return matches
    if re.search(r"\b(projetos|aplicacoes|aplicativos|sistemas|sites|prototipos)\b", query):
        groups = {
            "academico": r"academicos?|academicas?|faculdade|disciplina",
            "prototipagem fisica": r"fisicos?|hardware|eletronica|embarcados",
            "web": r"web|sites",
            "mobile": r"mobile|moveis",
        }
        filters = [kind for kind, pattern in groups.items()
                   if re.search(r"\b(?:" + pattern + r")\b", query)]
        if filters:
            def matches(project, kind):
                tags = [normalize(tag) for tag in project["tipo"]]
                return kind in tags or (kind == "web" and "simulador web" in tags)
            return [p["titulo"] for p in PROJECTS if all(matches(p, kind) for kind in filters)]
        return None
    if re.search(r"\b(curriculo|cv|outro projeto|outra aplicacao|formacao|contato|"
                 r"experiencia profissional|competencias|habilidades|rayssa)\b", query):
        return None

    # Do not let a previous topic override a new descriptive request.
    if re.search(r"\b(hospedagens?|hoteis|medicamentos?|remedios?|mercados?|"
                 r"pomodoro|tarefas escolares|mercado livre|pdv)\b", query):
        return None
    continuation = re.search(
        r"\b(ele|ela|esse|essa|isso|dele|dela|nesse|nessa|nele|nela|versao|"
        r"tecnologias|linguagens|stack|status|funciona|funcionalidades|objetivos?|"
        r"diferencial|diferenciais|link|repositorio|demonstracao|simulador|circuito|"
        r"impressao|montado|fisico|testado|componentes|limites|detalhes|feito|usou|"
        r"desenvolvido|codigo|finalidade|serve|hardware|firmware|testes|como)\b", query)
    if not continuation and not query.startswith("e "):
        return None
    for turn in reversed(history[-6:]):
        if turn.role != "user":
            names = ("raIA" if name == LEGACY_TITLE else name for name in getattr(turn, "projects", []))
            selected = [name for name in names if name in BY_TITLE]
            if selected:
                return selected
        found = mentions(turn.content)
        if found:
            return found
        if turn.role == "user":
            break
    return None


def records(titles, repositories):
    # Only enrich a record from its exact repository. Never join by substring.
    index = {r["github"].rstrip("/").casefold(): r for r in repositories if r.get("github")}
    result = []
    for title in titles:
        p = BY_TITLE[title]
        record = {k: v for k, v in p.items() if k not in (
            "logo", "resumoVitrine", "destaque", "vitrine", "rotuloDemo", "fontes", "links", "linkGithub", "linkDemo")}
        repo = index.get(p.get("linkGithub", "").rstrip("/").casefold())
        if repo:
            record["github"] = {k: repo[k] for k in ("linguagem", "ultimo_push_em", "criado_em")
                                if repo.get(k)}
        result.append(record)
    return result
