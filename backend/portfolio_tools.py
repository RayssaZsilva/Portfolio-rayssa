"""Read-only portfolio tools. Model output never supplies URLs or executable code."""
import json
from pathlib import Path
from google.genai import types, errors

PROJECTS = json.loads((Path(__file__).parent / "knowledge/projects.json").read_text())
TITLES = [p["titulo"] for p in PROJECTS]
SECTIONS = ["home", "sobre", "projetos", "habilidades", "contato"]
TOOLS = {
    "oferecer_curriculo": ("Disponibilize o PDF oficial para download.", {}),
    "consultar_projeto": ("Consulte um projeto e apresente seu cartão.", {"titulo": TITLES}),
    "mostrar_competencias": ("Apresente as competências técnicas da Rayssa.", {}),
    "mostrar_secao": ("Ofereça navegação para uma seção do portfólio.", {"secao": SECTIONS}),
}
DECLARATIONS = [
    types.FunctionDeclaration(
        name=name, description=description,
        parameters=types.Schema(
            type="OBJECT", required=list(fields) or None,
            properties={k: types.Schema(type="STRING", enum=v) for k, v in fields.items()},
        ) if fields else None,
    ) for name, (description, fields) in TOOLS.items()
]


def execute(name, args):
    if not isinstance(name, str) or name not in TOOLS or not isinstance(args, dict):
        raise ValueError("Ferramenta inválida")
    fields = TOOLS[name][1]
    if args.keys() != fields.keys() or any(args[k] not in allowed for k, allowed in fields.items()):
        raise ValueError("Parâmetros inválidos")
    if name == "consultar_projeto":
        project = PROJECTS[TITLES.index(args["titulo"])]
        return {"project": project["titulo"]}, project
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
        result["projetos"] = [
            {field: project[field] for field in ("titulo", "descricao", "tecnologias")}
            for project in PROJECTS
        ]
    return {"section": section}, result


def respond(client, model, contents, instructions):
    instructions += """
    Use as ferramentas conforme a intenção e o histórico, inclusive pedidos indiretos.
    Para currículo, competências, projeto específico ou navegação, chame as ferramentas
    correspondentes em uma rodada (até quatro chamadas). Para lista de projetos use
    mostrar_secao com projetos. Em caso de ambiguidade peça esclarecimento.
    Responda naturalmente em português usando os resultados. A interface mostra os
    cartões e botões. Não invente links, não diga que o download ou a navegação já ocorreu.
    """
    tools = [types.Tool(function_declarations=DECLARATIONS)]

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
            action, result = execute(call.name, {} if call.args is None else call.args)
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
    return (reply.text or "").strip(), actions
