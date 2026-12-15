import PortfolioActions from "./PortfolioActions";
import { resume } from "../portfolio";
import { useEffect, useRef, useState } from "react";
import "./Chatbot.css";
import ReactMarkdown from "react-markdown";

const STORAGE_KEY = "rai-chat-v2";
const MAX_HISTORY = 20;
const CHAT_TIMEOUT = 35000;
const errors = new Map([
  ["missing_configuration", "A inteligência artificial ainda não foi configurada neste ambiente."],
  ["provider_auth", "O serviço de IA recusou a autenticação."],
  ["model_unavailable", "O modelo de IA está indisponível neste ambiente."],
  ["provider_request", "A IA recusou a pergunta antes de consultar as ferramentas."],
  ["tool_result_rejected", "A IA recusou o resultado da consulta ao portfólio."],
  ["unsupported_tools", "O modelo configurado não aceita as ferramentas do portfólio."],
  ["provider_location", "A IA está indisponível na região do servidor."],
  ["rate_limit", "O limite de consultas foi atingido. Tente novamente mais tarde."],
  ["timeout", "A resposta demorou demais. Tente novamente."],
  ["invalid_response", "A resposta da IA não pôde ser processada."],
  ["empty_response", "A IA não retornou uma resposta. Reformule sua pergunta."],
]);

function errorMessage(status, code) {
  if (errors.has(code)) return errors.get(code);
  if (status === 429) return errors.get("rate_limit");
  if (status === 504 || status === 408) return errors.get("timeout");
  if (status === 401 || status === 403) return "O acesso ao chat foi recusado.";
  if (status === 422 || status === 400) return "Confira a mensagem e tente novamente.";
  if (status === 404) return "O endereço do serviço de chat não foi encontrado.";
  if (!status) return "Não foi possível conectar ao chat. Verifique sua conexão.";
  return "O chat está indisponível no momento. Tente novamente mais tarde.";
}
const WELCOME = {
  sender: "bot",
  text: "Olá! Eu sou a rAI, assistente virtual da Rayssa. Posso apresentar seus projetos, tecnologias, experiências e formação. O que gostaria de saber?",
  includeInHistory: false,
};
const SUGGESTIONS = [
  "Quais tecnologias a Rayssa conhece?",
  "Quais projetos ela desenvolveu?",
  "Qual é a experiência profissional dela?",
];

function loadMessages() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    if (!Array.isArray(saved)) return [WELCOME];
    const valid = saved
      .filter((item) =>
        item &&
        (item.sender === "user" || item.sender === "bot") &&
        typeof item.text === "string" &&
        item.text.trim() &&
        item.text.length <= 4000
      )
      .slice(-MAX_HISTORY)
      .map(({ sender, text, actions }) => ({ sender, text, actions }));
    // Discard orphaned turns left in storage by older versions.
    const complete = valid.filter((item, i) => item.sender === "user"
      ? valid[i + 1]?.sender === "bot"
      : valid[i - 1]?.sender === "user");
    return [WELCOME, ...complete];
  } catch {
    return [WELCOME];
  }
}

export default function Chatbot({ rai, isOpen, setIsOpen, setDock }) {
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [messages, setMessages] = useState(loadMessages);
  const messagesEndRef = useRef(null);
  const sendingRef = useRef(false);
  const windowRef = useRef(null);
  const launcherRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    const viewport = window.visualViewport;
    const updateViewport = () => {
      const panel = windowRef.current;
      if (!panel) return;
      panel.style.setProperty("--chat-visible-height", `${viewport?.height ?? window.innerHeight}px`);
      panel.style.setProperty("--chat-visible-top", `${viewport?.offsetTop ?? 0}px`);
    };
    updateViewport();
    viewport?.addEventListener("resize", updateViewport);
    viewport?.addEventListener("scroll", updateViewport);
    window.addEventListener("resize", updateViewport);
    // Focus the close control without opening the virtual keyboard automatically.
    windowRef.current?.querySelector(".chatbot-close")?.focus({ preventScroll: true });
    return () => {
      viewport?.removeEventListener("resize", updateViewport);
      viewport?.removeEventListener("scroll", updateViewport);
      window.removeEventListener("resize", updateViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    const launcher = launcherRef.current;
    const calendar = document.querySelector(".calendar-card");
    if (!launcher || !calendar) return;
    const position = () => {
      const box = calendar.getBoundingClientRect();
      const edge = window.innerHeight - 18;
      const overlap = box.right > launcher.offsetLeft && box.bottom > edge - launcher.offsetHeight
        && box.top < edge;
      launcher.style.translate = overlap ? `0 ${box.top - edge - 8}px` : "";
    };
    const observer = new ResizeObserver(position);
    observer.observe(calendar);
    window.addEventListener("scroll", position, { passive: true });
    window.addEventListener("resize", position);
    position();
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", position);
      window.removeEventListener("resize", position);
    };
  }, [isOpen]);

  const [reply, setReply] = useState(null);
  useEffect(() => {
    if (!isOpen) return;
    if (isLoading || !reply) {
      const hold = () => rai.transition(isLoading ? "thinking" : "listening");
      hold();
      return rai.subscribe(() => {
        if (rai.get().state === "idle") hold();
      });
    }
    if (reply.error) {
      rai.transition("idle");
      return;
    }
    rai.play("speak", "agent", undefined, reply.text);
    const timer = setTimeout(() => {
      if (reply.actions?.length) {
        rai.transition(reply.actions.some(a => a?.download === "cv") ? "happy" : "pointing");
      } else rai.transition("listening");
    }, Math.min(3800, Math.max(1400, reply.text.length * 45)));
    return () => clearTimeout(timer);
  }, [isOpen, isLoading, rai, reply]);

  const closeChat = () => {
    rai.transition("farewell");
    setReply(null);
    setIsOpen(false);
    requestAnimationFrame(() => launcherRef.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    try {
      const toSave = messages
        .filter((item) => item.includeInHistory !== false)
        .slice(-MAX_HISTORY)
        .map(({ sender, text, actions }) => ({ sender, text, actions }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
    } catch (error) {
      console.warn("Não foi possível salvar o histórico:", error);
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen) {
      const scroller = messagesEndRef.current?.parentElement;
      scroller?.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
    }
  }, [messages, isLoading, isOpen]);

  const clearChat = () => {
    if (sendingRef.current) return;
    setReply(null);
    setMessages([WELCOME]);
    setMessage("");
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* Armazenamento indisponível */ }
  };

  const sendMessage = async (suggestion) => {
    const userMessage = (typeof suggestion === "string" ? suggestion : message).trim();
    if (!userMessage || userMessage.length > 4000 || sendingRef.current) return;

    const history = messages
      .filter((item) => item.includeInHistory !== false)
      .slice(-MAX_HISTORY)
      .map((item) => ({
        role: item.sender === "user" ? "user" : "assistant",
        content: item.text,
        ...(item.sender === "bot" && Array.isArray(item.actions) && {
          projects: item.actions.map(action => action?.project).filter(Boolean).slice(0, 4),
        }),
      }));

    sendingRef.current = true;
    setIsLoading(true);
    setMessage("");
    // Only complete exchanges should be included in future Gemini requests.
    const outgoing = { sender: "user", text: userMessage, includeInHistory: false };
    setMessages((prev) => {
      const retry = prev.at(-1)?.error && prev.at(-2)?.sender === "user"
        && prev.at(-2).text === userMessage;
      return [...(retry ? prev.slice(0, -2) : prev), outgoing];
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), CHAT_TIMEOUT);
    let status = 0;
    let code;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage, history }),
      });
      status = response.status;
      const data = await response.json();
      if (!response.ok || typeof data?.response !== "string" || !data.response.trim()) {
        code = response.ok ? "invalid_response" : data?.detail;
        throw new Error("chat");
      }
      const result = { sender: "bot", text: data.response,
        actions: Array.isArray(data.actions) ? data.actions : [] };
      setMessages((prev) => [
        ...prev.map(item => item === outgoing ? { sender: "user", text: userMessage } : item),
        result,
      ]);
      if (windowRef.current) setReply(result);
    } catch {
      if (windowRef.current) setReply({ error: true });
      setMessage(userMessage);
      const text = errorMessage(status, controller.signal.aborted ? "timeout" : code);
      setMessages((prev) => [
        ...prev, { sender: "bot", text, error: true, includeInHistory: false },
      ]);
    } finally {
      clearTimeout(timeout);
      sendingRef.current = false;
      setIsLoading(false);
    }
  };

  const showSuggestions =
    !messages.some((msg) => msg.sender === "user");

  return (
    <>
      {!isOpen && (
        <button
          ref={launcherRef}
          aria-haspopup="dialog"
          className="chatbot-button"
          onClick={() => setIsOpen(true)}
          aria-label="Abrir chat"
        >
          <span className="chatbot-button-text">
            Chat rAI
          </span>
          <span className="chatbot-button-icon">
            🪼
          </span>
        </button>
      )}

      {isOpen && (
        <div ref={windowRef} className="chatbot-window" role="dialog" aria-labelledby="rai-title"
          onKeyDown={(event) => { if (event.key === "Escape") closeChat(); }}>
          <div className="chatbot-header">
            <div className="chatbot-title">
              <div className="rai-dock" ref={setDock} aria-label="rAI interativa" />

              <div>
                <h2 id="rai-title">Assistente rAI </h2>
                <p>Assistente virtual • Portfólio</p>
              </div>
            </div>

            <div className="rai-header-actions">
              <button
                type="button"
                className="rai-clear"
                onClick={clearChat}
                disabled={isLoading}
                title="Limpar conversa"
                aria-label="Limpar conversa"
              >
                ↺
              </button>

              <button
                className="chatbot-close"
                onClick={closeChat}
                aria-label="Fechar assistente"
              >
                ×
              </button>
            </div>
          </div>

          <div className="chatbot-messages" role="log" aria-label="Conversa com rAI" aria-live="polite">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`chatbot-message-row ${msg.sender}`}
              >

                <div role={msg.error ? "alert" : undefined} className={`chatbot-message ${msg.sender}`}>
                  {msg.sender === "bot" ? (
                    <>
                      <ReactMarkdown skipHtml components={{ img: () => null }}>
                        {msg.text}
                      </ReactMarkdown>
                      <PortfolioActions actions={msg.actions} close={closeChat} />
                    </>
                  ) : (
                    msg.text
                  )}
                </div>

              </div>
            ))}

            {showSuggestions && !isLoading && (
              <div className="rai-suggestions">
                <a className="rai-action" href={resume} download>Baixar currículo (PDF)</a>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => sendMessage(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            )}

            {isLoading && (
              <div className="chatbot-message-row bot">
                <div className="chatbot-typing">
                  <span></span>
                  <span></span>
                  <span></span>
                  <small>rAI está digitando...</small>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <form
            className="chatbot-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              aria-label="Mensagem para rAI"
              className="chatbot-input"
              type="text"
              value={message}
              maxLength={4000}
              onChange={(e) => { setReply(null); setMessage(e.target.value); }}
              placeholder={
                isLoading
                  ? "Aguarde a resposta..."
                  : "Pergunte algo sobre a Rayssa..."
              }
              disabled={isLoading}
            />

            <button
              className="chatbot-send"
              type="submit"
              disabled={isLoading || !message.trim()}
              aria-label="Enviar mensagem"
            >
              {isLoading ? "•••" : "➤"}
            </button>
          </form>
        </div>
      )}
    </>
  );
}
