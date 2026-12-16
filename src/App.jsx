import "./index.css";
import { useRef, useState } from "react";
import { createRaia } from "./raia/controllers";
import { MotionConfig } from "framer-motion";
import RaiaChat from "./components/RaiaChat"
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
  const [raia] = useState(createRaia);
  const [open, setOpen] = useState(false);
  const [avatarVisible, setAvatarVisible] = useState(false);
  const avatarRef = useRef(null);
  const [dock, setDock] = useState(null);
  return (
    <MotionConfig reducedMotion="user"><div className="app">
      <Background />
      <CustomCursor />

      <Navbar />

      <main>
        <Hero avatarRef={avatarRef} onVisibility={setAvatarVisible} raia={raia} dock={dock} openChat={() => setOpen(true)} />
        <RaiaChat avatarRef={avatarRef} avatarVisible={avatarVisible} raia={raia} isOpen={open} setIsOpen={setOpen} setDock={setDock} />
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