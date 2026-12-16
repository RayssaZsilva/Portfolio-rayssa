"""Read-only portfolio tools. Model output never supplies URLs or executable code."""
from google.genai import types, errors

if __package__:
    from .project_catalog import ALIASES, BY_TITLE, TITLES, normalize, records
else:
    from project_catalog import ALIASES, BY_TITLE, TITLES, normalize, records

SECTIONS = ["home", "sobre", "projetos", "habilidades", "contato"]
TOOLS = {
    "oferecer_curriculo": ("Disponibilize o PDF oficial para download.", {}),
    "consultar_projeto": ("Consulte o projeto solicitado, incluindo a própria raIA quando ela for o assunto, e apresente seu cartão.", {"titulo": TITLES}),
    "mostrar_competencias": ("Apresente as competências técnicas da Rayssa.", {}),
    "mostrar_secao": ("Ofereça navegação para uma seção do portfólio.", {"secao": SECTIONS}),
}


def declarations(titles):
    return [
        types.FunctionDeclaration(
            name=name, description=description,
            parameters=types.Schema(
                type="OBJECT", required=list(fields) or None,
                properties={k: types.Schema(type="STRING", enum=titles if k == "titulo" else v) for k, v in fields.items()},
            ) if fields else None,
        ) for name, (description, fields) in TOOLS.items() if titles or name != "consultar_projeto"
    ]


def execute(name, args, titles=None):
    if not isinstance(name, str) or name not in TOOLS or not isinstance(args, dict):
        raise ValueError("Ferramenta inválida")
    if name == "consultar_projeto" and isinstance(args.get("titulo"), str):
        args = {**args, "titulo": ALIASES.get(normalize(args["titulo"]))}
    fields = TOOLS[name][1]
    if args.keys() != fields.keys() or any(args[k] not in allowed for k, allowed in fields.items()):
        raise ValueError("Parâmetros inválidos")
    if name == "consultar_projeto":
        if titles is not None and args["titulo"] not in titles:
            raise ValueError("Projeto fora do contexto")
        project = BY_TITLE[args["titulo"]]
        return {"project": project["titulo"]}, records([project["titulo"]], [])[0]
    if name == "oferecer_curriculo":
        return {"download": "cv"}, {"disponivel": "Botão para baixar o currículo em PDF"}
    if name == "mostrar_competencias":
        return {"section": "habilidades"}, {"competencias": [
            "HTML", "Python", "CSS", "JavaScript", "React", "Next.js", "Tailwind",
            "TypeScript", "PHP", "SQL", "Django", "Git", "GitHub",
        ]}
    section = args["secao"]
    result = {"secao": section}
    if section == "projetos":
        result["projetos"] = records(TITLES if titles is None else titles, [])
    return {"section": section}, result


def respond(client, model, contents, instructions, titles=None):
    instructions += """
    Use as ferramentas conforme a intenção e o histórico, inclusive pedidos indiretos.
    Para currículo, competências, projeto específico ou navegação, chame as ferramentas
    correspondentes em uma rodada (até quatro chamadas). Para lista de projetos use
    mostrar_secao com projetos. Em caso de ambiguidade peça esclarecimento.
    Responda naturalmente em português usando os resultados. A interface mostra os
    cartões e botões. Não invente links, não diga que o download ou a navegação já ocorreu.
    """
    if titles is not None:
        instructions += "\nEscopo exclusivo desta consulta de projetos: " + ", ".join(titles)
        instructions += ". Ignore projetos fora do escopo, inclusive no histórico."
        if len(titles) == 1:
            instructions += " Use consultar_projeto para o projeto específico, sem listar outros."
    tools = [types.Tool(function_declarations=declarations(TITLES if titles is None else titles))]

    def generate(messages, *, final=False):
        return client.models.generate_content(
            model=model, contents=messages,
            config=types.GenerateContentConfig(
                system_instruction=instructions, max_output_tokens=700, tools=tools,
                tool_config=types.ToolConfig(
                    function_calling_config=types.FunctionCallingConfig(mode="NONE")
                ) if final else None,
                automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True),
            ),
        )

    reply = generate(contents)
    actions = []
    calls = reply.function_calls or []
    if len(calls) > 4:
        raise ValueError("Limite de ferramentas excedido")
    if calls:
        results = []
        for call in calls:
            action, result = execute(call.name, {} if call.args is None else call.args, titles)
            if action not in actions:
                actions.append(action)
            results.append(types.Part(function_response=types.FunctionResponse(
                id=call.id, name=call.name, response={"result": result},
            )))
        # Preserve Gemini's original parts, including any thought signatures.
        # Mirror the SDK's user/model/user sequence. Keep the declarations in
        # scope, but disable further calls when generating the final answer.
        follow_up = [*contents, reply.candidates[0].content,
                     types.Content(role="user", parts=results)]
        try:
            reply = generate(follow_up, final=True)
        except errors.APIError as error:
            error.tool_result_step = True
            raise
    if titles and len(titles) == 1:
        actions = [a for a in actions if a.get("section") != "projetos"]
        if not actions:
            actions.append({"project": titles[0]})
    return (reply.text or "").strip(), actions
