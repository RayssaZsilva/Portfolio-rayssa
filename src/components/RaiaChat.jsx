import { greeting } from '../../backend/knowledge/voice.json';
import { clearAudio } from "../voice/neural";
import { AudioLines, Mic, Volume2, Square, X } from "lucide-react";
import { useRaiaVoice } from "../voice/useRaiaVoice";
import PortfolioActions from "./PortfolioActions";
import { resume } from "../portfolio";
import { useEffect, useRef, useState } from "react";
import "./RaiaChat.css";
import ReactMarkdown from "react-markdown";

const STORAGE_KEY = "raia-chat-v2";
const LEGACY_KEY = "rai-chat-v2";

// Upgrade the old identity in replies and project references, preserving user input and URLs.
function restoreTurn({ sender, text, actions }) {
  if (sender === "bot") {
    text = text.replace(/https?:\/\/\S+|\brAI\b/g, value => value === "rAI" ? "raIA" : value);
  }
  return { sender, text, actions: Array.isArray(actions) ? actions.map(action =>
    action?.project === "rAI" ? { ...action, project: "raIA" } : action
  ) : undefined };
}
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
  text: greeting,
  includeInHistory: false,
};
const SUGGESTIONS = [
  "Quais tecnologias a Rayssa conhece?",
  "Quais projetos ela desenvolveu?",
  "Qual é a experiência profissional dela?",
];

function loadMessages() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? localStorage.getItem(LEGACY_KEY) ?? "[]");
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
      .map(restoreTurn);
    // Discard orphaned turns left in storage by older versions.
    const complete = valid.filter((item, i) => item.sender === "user"
      ? valid[i + 1]?.sender === "bot"
      : valid[i - 1]?.sender === "user");
    return [WELCOME, ...complete];
  } catch {
    return [WELCOME];
  }
}

export default function RaiaChat({ raia, isOpen, setIsOpen, setDock, avatarVisible, avatarRef }) {
  const [message, setMessage] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const voice = useRaiaVoice(raia, setMessage, {
    isOpen, isLoading, onQuestion: text => sendMessage(text, true),
  });
  const { phase, phrase, recording, reading } = voice;
  const continuous = voice.mode !== "off";
  const paused = voice.mode === "paused";
  const dictating = recording && !continuous;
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
    // When WebGL is unavailable or loading, keep the launcher clear of the calendar.
    if (avatarVisible) return;
    let observer;
    function watchCorner() {
      observer?.disconnect();
      const top = Math.max(0, window.innerHeight - 96);
      const left = Math.max(0, window.innerWidth - 96);
      observer = new IntersectionObserver(([entry]) => {
        launcher.style.translate = entry.isIntersecting
          ? `0 -${Math.ceil(entry.boundingClientRect.height) + 96}px` : "";
      }, { rootMargin: `-${top}px 0px 0px -${left}px` });
      observer.observe(calendar);
    }
    watchCorner();
    window.addEventListener("resize", watchCorner);
    return () => {
      observer.disconnect();
      launcher.style.translate = "";
      window.removeEventListener("resize", watchCorner);
    };
  }, [isOpen, avatarVisible]);

  const [reply, setReply] = useState(null);
  useEffect(() => {
    if (!isOpen) return;
    if (phase === "speaking") {
      raia.play("speak", "agent", undefined, phrase);
      // A negative position keeps the original rhythmic articulation until
      // a browser supplies the first word boundary.
      raia.setSpeechIndex(-1);
      return;
    }
    if (phase === "preparing") {
      raia.transition("idle");
      return;
    }
    if (recording || isLoading || (!reply && !continuous)) {
      const hold = () => raia.transition(isLoading ? "thinking" : "listening");
      hold();
      return raia.subscribe(() => {
        if (raia.get().state === "idle") hold();
      });
    }
    if (!reply || reply.error || reply.voice) {
      raia.transition("idle");
      return;
    }
    raia.play("speak", "agent", undefined, reply.text);
    const timer = setTimeout(() => {
      if (reply.actions?.length) {
        raia.transition(reply.actions.some(a => a?.download === "cv") ? "happy" : "pointing");
      } else raia.transition("listening");
    }, Math.min(3800, Math.max(1400, reply.text.length * 45)));
    return () => clearTimeout(timer);
  }, [isOpen, isLoading, raia, reply, phase, phrase, recording, continuous]);

  const closeChat = () => {
    voice.end();
    raia.transition("farewell");
    setReply(null);
    setIsOpen(false);
    requestAnimationFrame(() => {
      const target = avatarVisible ? avatarRef.current : launcherRef.current;
      target?.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    try {
      const toSave = messages
        .filter((item) => item.includeInHistory !== false)
        .slice(-MAX_HISTORY)
        .map(({ sender, text, actions }) => ({ sender, text, actions }));
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      if (toSave.length) localStorage.removeItem(LEGACY_KEY);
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
    clearAudio();
    setReply(null);
    voice.end();
    setMessages([WELCOME]);
    setMessage("");
    try { localStorage.removeItem(LEGACY_KEY); localStorage.removeItem(STORAGE_KEY); } catch { /* Armazenamento indisponível */ }
  };

  async function sendMessage(suggestion, spoken = false) {
    const userMessage = (typeof suggestion === "string" ? suggestion : message).trim();
    if (dictating || !userMessage || userMessage.length > 4000 || sendingRef.current) return;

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

    if (continuous && !spoken) voice.pause();
    else voice.stop();
    // The input and submit button become disabled and suggestions disappear.
    // Keep Escape available without reopening the mobile keyboard.
    if (!spoken && windowRef.current?.contains(document.activeElement)) {
      windowRef.current.querySelector(".chatbot-close")?.focus({ preventScroll: true });
    }
    sendingRef.current = true;
    setIsLoading(true);
    if (!spoken) setMessage("");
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
        body: JSON.stringify({ message: userMessage, history, ...(spoken && { voice_mode: true }) }),
      });
      status = response.status;
      const data = await response.json();
      if (!response.ok || typeof data?.response !== "string" || !data.response.trim()) {
        code = response.ok ? "invalid_response" : data?.detail;
        throw new Error("chat");
      }
      const result = { sender: "bot", text: data.response, speechToken: data.speechToken,
        actions: Array.isArray(data.actions) ? data.actions : [] };
      setMessages((prev) => [
        ...prev.map(item => item === outgoing ? { sender: "user", text: userMessage } : item),
        result,
      ]);
      if (windowRef.current) {
        if (spoken) voice.read(result.text, "continuous", result.speechToken);
        // A delayed voice reply after pause/end stays in the transcript only.
        setReply(spoken ? { voice: true } : result);
      }
    } catch {
      if (windowRef.current) setReply({ error: true });
      if (spoken) voice.pause();
      if (!spoken || !message) setMessage(userMessage);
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
          inert={avatarVisible}
          aria-hidden={avatarVisible}
          tabIndex={avatarVisible ? -1 : 0}
          onClick={() => setIsOpen(true)}
          aria-label="Chat raIA — abrir conversa"
        >
          <img className="chatbot-button-icon" src="/preview/raia.webp" alt="" width="48" height="48" />
          <span className="chatbot-button-text">Chat raIA</span>
        </button>
      )}

      {isOpen && (
        <div ref={windowRef} className="chatbot-window" role="dialog" aria-labelledby="raia-title"
          onKeyDown={(event) => {
            if (event.key !== "Escape") return;
            if (continuous && !paused) voice.pause();
            else if (recording || reading) voice.stop();
            else closeChat();
          }}>
          <div className="chatbot-header">
            <div className="chatbot-title">
              <div className="raia-dock" ref={setDock} aria-label="raIA interativa" />

              <div>
                <h2 id="raia-title">Assistente raIA </h2>
                <p>Assistente virtual • Portfólio</p>
              </div>
            </div>

            <div className="raia-header-actions">
              <button
                type="button"
                className="raia-clear"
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

          <div className="chatbot-messages" role="log" aria-label="Conversa com raIA" aria-live="polite">
            {messages.map((msg, index) => (
              <div
                key={index}
                className={`chatbot-message-row ${msg.sender}`}
              >

                <div role={msg.error ? "alert" : undefined} className={`chatbot-message ${msg.sender}`}>
                  {msg.sender === "bot" ? (
                    <>
                      <ReactMarkdown skipHtml disallowedElements={["img", "a"]} unwrapDisallowed>
                        {msg.text}
                      </ReactMarkdown>
                      <PortfolioActions actions={msg.actions} close={closeChat} />
                      {voice.canRead && !msg.error && (
                        <button type="button" className="raia-read" title={voice.voiceName || undefined} disabled={recording || isLoading}
                          onClick={() => {
                            setReply({ voice: true });
                            voice.read(msg.text, "manual", msg.speechToken);
                          }}>
                          <Volume2 size={16} aria-hidden="true" /> Ouvir resposta
                        </button>
                      )}
                    </>
                  ) : (
                    msg.text
                  )}
                </div>

              </div>
            ))}

            {showSuggestions && !isLoading && (
              <div className="raia-suggestions">
                <a className="raia-action" href={resume} download>Baixar currículo (PDF)</a>
                {SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={dictating}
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
                  <small>raIA está digitando...</small>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          <div className="raia-voice-bar">
            {!continuous && voice.canRead && voice.canListen && !reading && !recording && (
              <button type="button" className="raia-voice-toggle raia-start" disabled={isLoading}
                title="Envia a fala automaticamente e volta a ouvir após cada resposta"
                onClick={() => { setReply({ voice: true }); voice.resume(); }}>
                <AudioLines size={16} aria-hidden="true" /> Iniciar conversa por voz
              </button>
            )}
            {continuous && (
              <button type="button" className="raia-voice-toggle" disabled={paused && isLoading}
                onClick={() => paused ? voice.resume() : voice.pause()}>
                {paused ? "Retomar" : "Pausar"}
              </button>
            )}
            <span role="status" aria-live="polite" className="raia-voice-status">
              {continuous ? (
                paused ? "Conversa pausada. " + voice.notice :
                isLoading ? "Pensando…" :
                phase === "preparing" ? voice.notice :
                phase === "speaking" ? "Respondendo…" :
                phase === "listening" ? "Ouvindo você…" : "Aguardando…"
              ) : voice.notice || (!voice.canListen ? "Para ditar, use o teclado do dispositivo." :
                !voice.canRead ? "Leitura disponível pelo leitor de tela." : "")}
            </span>
            {continuous && (
              <button type="button" className="raia-stop" aria-label="Encerrar conversa por voz"
                onClick={() => voice.end("Microfone desativado.")}>Encerrar</button>
            )}
            {reading && (
              <button className="raia-stop" type="button" aria-label="Parar de falar"
                onClick={() => voice.stop()}>
                <Square size={12} fill="currentColor" /> Parar
              </button>
            )}
          </div>
          <form
            className="chatbot-form"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              aria-label="Mensagem para raIA"
              className="chatbot-input"
              type="text"
              value={dictating && voice.preview ? [message, voice.preview].filter(Boolean).join(" ") : message}
              readOnly={dictating}
              maxLength={4000}
              onChange={(e) => {
                if (continuous && !paused) voice.pause();
                else if (!reading) {
                  voice.stop();
                  setReply(null);
                }
                setMessage(e.target.value);
              }}
              placeholder={
                isLoading
                  ? "Aguarde a resposta..."
                  : recording ? voice.preview || "Ouvindo…" : "Sua mensagem…"
              }
              disabled={isLoading}
            />

            {!continuous && voice.canListen && (
              <button type="button" className="raia-mic" aria-pressed={recording}
                aria-label={recording ? "Cancelar ditado" : "Ditar mensagem"}
                title={recording ? "Cancelar ditado" : "Ditar em português e revisar antes do envio"}
                disabled={isLoading}
                onClick={() => {
                  if (recording) voice.stop("Ditado cancelado.");
                  else {
                    setReply({ voice: true });
                    voice.dictate(message);
                  }
                }}>
                {recording ? <X size={20} /> : <Mic size={20} />}
              </button>
            )}
            <button
              className="chatbot-send"
              type="submit"
              disabled={dictating || isLoading || !message.trim()}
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
