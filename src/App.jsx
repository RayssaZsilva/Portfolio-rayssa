import "./index.css";
import { useState } from "react";
import { createRai } from "./rai/controllers";
import { MotionConfig } from "framer-motion";
import Chatbot from "./components/Chatbot"
import Navbar from "./components/Navbar";
import Hero from "./components/Hero";
import About from "./components/About";
import Skills from "./components/Skills";
import Projects from "./components/Projects";
import Socials from "./components/Socials";
import Footer from "./components/Footer";

import Background from "./components/Background";
import CustomCursor from "./components/CustomCursor";

function App() {
  const [rai] = useState(createRai);
  const [open, setOpen] = useState(false);
  const [dock, setDock] = useState(null);
  return (
    <MotionConfig reducedMotion="user"><div className="app">
      <Background />
      <CustomCursor />

      <Navbar />

      <main>
        <Hero rai={rai} dock={dock} openChat={() => setOpen(true)} />
        <Chatbot rai={rai} isOpen={open} setIsOpen={setOpen} setDock={setDock} />
        <About />
        <Skills />
        <Projects />
        <Socials />
      </main>

      <Footer />
    </div></MotionConfig>
  );
}

export default App;