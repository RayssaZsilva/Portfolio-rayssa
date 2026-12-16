import { motion } from "framer-motion";

export default function About() {
  return (
    <section id="sobre" className="about container">
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8 }}
        viewport={{ once: true }}
        className="about-card"
      >
        <img
          className="about-portrait"
          src="/preview/perfil.jpeg"
          alt="Foto de Rayssa"
          loading="lazy"
          decoding="async"
        />
        <div>
          <h2>Minha trajetória</h2>
          <p>Sou estudante de Ciência da Computação e desenvolvedora em formação.</p>
          <p>
            Tenho interesse em desenvolvimento de software, inteligência artificial,
            automação de processos e integração de sistemas.
          </p>
          <p>
            Meu objetivo é desenvolver soluções inteligentes e inovadoras que resolvam
            problemas reais, otimizem tarefas e conectem tecnologia às necessidades
            das pessoas.
          </p>
        </div>
      </motion.div>
    </section>
  );
}
