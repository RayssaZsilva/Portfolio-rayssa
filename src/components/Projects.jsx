import catalogo from "../../backend/knowledge/projects.json";
import { motion } from "framer-motion";
import ProjectsCarousel from "./ProjectsCarousel";

const projetos = catalogo
  .filter(projeto => projeto.vitrine)
  .map(projeto => ({ ...projeto, descricao: projeto.resumoVitrine }));
export default function Projects() {

  return (
    <section id="projetos" className="projects">
      <motion.div
        initial={{
          opacity: 0,
          y: 40,
        }}
        whileInView={{
          opacity: 1,
          y: 0,
        }}
        transition={{
          duration: 0.8,
        }}
        viewport={{
          once: true,
        }}
      >
        <ProjectsCarousel projects={projetos} />
      </motion.div>
    </section>
  );
}