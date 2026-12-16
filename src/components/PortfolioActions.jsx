import projects from "../../backend/knowledge/projects.json";
import { resume, sections } from "../portfolio";

function ProjectResult({ project }) {
  const links = [
    ...(project.linkDemo ? [{ rotulo: project.rotuloDemo || "Ver demonstração", url: project.linkDemo }] : []),
    ...(project.links || []),
    ...(project.linkGithub ? [{ rotulo: "Ver no GitHub", url: project.linkGithub }] : []),
  ];
  return <div className="raia-result">
    <strong>{project.titulo}</strong>
    <p>{project.descricao}</p>
    <details>
      <summary>Ficha do projeto</summary>
      <dl>
        <dt>Tipo</dt><dd>{project.tipo.join(" · ")}</dd>
        <dt>Tecnologias</dt><dd>{project.tecnologias.join(", ") || "Não informadas"}</dd>
        <dt>Funcionalidades</dt><dd>{project.funcionalidades.join(" · ")}</dd>
        {project.diferencial && <><dt>Diferencial</dt><dd>{project.diferencial}</dd></>}
        <dt>Status</dt><dd>{project.status || "Não confirmado"}</dd>
      </dl>
      {project.versoes?.map(v => <p key={v.nome}><b>{v.nome}</b> — {v.detalhes}</p>)}
    </details>
    {links.map(({ rotulo, url }) => (
      <a key={url} className="raia-action" href={url} target="_blank" rel="noreferrer"
        aria-label={rotulo + " — " + project.titulo}>{rotulo}</a>
    ))}
  </div>;
}

export default function PortfolioActions({ actions, close }) {
  if (!Array.isArray(actions)) return null;
  return actions.slice(0, 4).map((action, index) => {
    if (action?.download === "cv") {
      return <a className="raia-action" key={index} href={resume} download>Baixar currículo (PDF)</a>;
    }
    const project = projects.find(p => p.titulo === action?.project);
    if (project) return <ProjectResult key={index} project={project} />;
    const id = action?.section;
    if (!sections.has(id)) return null;
    return <div className="raia-result" key={index}>
      <a className="raia-action" href={`#${id}`} onClick={close}>Ver {sections.get(id)}</a>
    </div>;
  });
}
