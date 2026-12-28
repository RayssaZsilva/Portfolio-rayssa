import { motion } from "framer-motion";
import {
  FiExternalLink,
  FiGithub,
} from "react-icons/fi";

export default function ProjectCard({
  titulo,
  foto,
  fotoAlt,
  logo,
  descricao,
  tecnologias,
  linkDemo,
  linkGithub,
  destaque = false,
  decorativeCopy = false,
}) {
  return (
    <motion.article

      transition={{
        duration: 0.3,
      }}
      className={`project-card ${
        destaque ? "project-card-featured" : ""
      }`}
    >
      <div className="project-glow" />

      {destaque && (
        <span className="project-highlight">
          Projeto em destaque
        </span>
      )}

      {foto && (
        <img className="project-photo" src={foto} alt={fotoAlt || `Tela do projeto ${titulo}`} draggable={false} />
      )}

      <h3 className="project-title">
        {logo && (
          <img
            src={logo} loading="lazy" decoding="async"
            alt={`Logo ${titulo}`}
            className="project-logo"
          />
        )}

        {titulo}
      </h3>

      <p>{descricao}</p>

      <div className="techs">
        {tecnologias.map((tech) => (
          <span key={tech}>
            {tech}
          </span>
        ))}
      </div>

      {(linkDemo || linkGithub) && (
        <div className="project-links">

          {linkDemo && (
            <a
              tabIndex={decorativeCopy ? -1 : undefined}
              href={linkDemo}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-demo"
              aria-label={`Acessar demonstração do projeto ${titulo}`}
            >
              <FiExternalLink />
              Acessar
            </a>
          )}

          {linkGithub && (
            <a
              tabIndex={decorativeCopy ? -1 : undefined}
              href={linkGithub}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-github"
              aria-label={`Abrir repositório do projeto ${titulo}`}
            >
              <FiGithub />
              Repositório
            </a>
          )}

        </div>
      )}
    </motion.article>
  );
}