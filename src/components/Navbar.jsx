import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

const links = [
  { name: "Início", id: "home" },
  { name: "Sobre", id: "sobre" },
  { name: "Tecnologias", id: "habilidades" },
  { name: "Projetos", id: "projetos" },
  { name: "Contato", id: "contato" },
];

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scroll, setScroll] = useState(false);

  const [active, setActive] = useState("home");

  useEffect(() => {
    const sections = links.map(({ id }) => document.getElementById(id)).filter(Boolean);
    let frame;
    function update() {
      frame = undefined;
      const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const line = Math.max(104, window.innerHeight * 0.3);
      const current = atEnd ? sections.at(-1) :
        sections.findLast(section => section.getBoundingClientRect().top <= line);
      setActive(current?.id ?? "home");
      setScroll(window.scrollY > 30);
    }
    function schedule() {
      frame ??= requestAnimationFrame(update);
    }
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, []);

  const headerRef = useRef(null);
  const toggleRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event) => {
      if (!headerRef.current?.contains(event.target)) setOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        toggleRef.current?.focus();
      }
    };
    const closeOnResize = () => setOpen(false);
    document.addEventListener("pointerdown", closeOutside);
    document.addEventListener("keydown", closeEscape);
    window.addEventListener("resize", closeOnResize);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      document.removeEventListener("keydown", closeEscape);
      window.removeEventListener("resize", closeOnResize);
    };
  }, [open]);

  function goTo(id) {
    setOpen(false);

    document.getElementById(id)?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
      block: "start",
    });
  }

  return (
    <header ref={headerRef} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} className={`navbar ${scroll ? "navbar-scroll" : ""}`}>
      <div className="container navbar-content">
        <button
          ref={toggleRef}
          aria-controls="primary-navigation"
          className="mobile-button"
          type="button"
          aria-label={open ? "Fechar menu" : "Abrir menu"}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
        >
          {open ? <X size={26} /> : <Menu size={26} />}
        </button>

        <nav
          id="primary-navigation"
          className={`menu ${open ? "active" : ""}`}
          aria-label="Navegação principal"
        >
          {links.map((item) => (
            <button
              key={item.id}
              aria-current={active === item.id ? "location" : undefined}
              type="button"
              onClick={() => goTo(item.id)}
            >
              {item.name}
            </button>
          ))}
        </nav>
      </div>
    </header>
  );
}