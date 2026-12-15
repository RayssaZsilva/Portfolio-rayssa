import projects from "../../backend/knowledge/projects.json";
import { resume, sections } from "../portfolio";

export default function PortfolioActions({ actions, close }) {
  if (!Array.isArray(actions)) return null;
  return actions.slice(0, 4).map((action, index) => {
    if (action?.download === "cv") {
      return <a className="rai-action" key={index} href={resume} download>Baixar currículo (PDF)</a>;
    }
    const project = projects.find(p => p.titulo === action?.project);
    const id = project ? "projetos" : action?.section;
    if (!sections.has(id)) return null;
    return <div className="rai-result" key={index}>
      {project && <>
        <strong>{project.titulo}</strong>
        <p>{project.descricao}</p>
        {project.linkDemo && <a href={project.linkDemo} target="_blank" rel="noreferrer">Ver demonstração</a>}
      </>}
      <a className="rai-action" href={`#${id}`} onClick={close}>Ver {sections.get(id)}</a>
    </div>;
  });
}
