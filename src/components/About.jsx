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

          <span className="badge">
      <img
    src="/preview/perfil.jpeg" loading="lazy" decoding="async"
    alt="Foto de Rayssa"
    style={{
      width: "130px",
      height: "180px",
      borderRadius: "70%",
      objectFit: "cover",
      objectPosition: "center 70%",
      display:"block",
      margin:"0 auto",
     }}
       />

            <h1>Sobre mim</h1>

        </span>

        <h2>

          Olá, eu sou Rayssa Silva

        </h2>

        <p>

          Sou estudante de Ciência da Computação e desenvolvedora em formação.

        </p>

        
    <p>
  Tenho interesse em desenvolvimento de software,
  inteligência artificial, automação de processos
  e integração de sistemas.
    </p>

    <p>
  Meu objetivo é desenvolver soluções inteligentes
  e inovadoras que resolvam problemas reais,
  otimizem tarefas e conectem tecnologia
  às necessidades das pessoas.
    </p>


      </motion.div>

    </section>

  );
}