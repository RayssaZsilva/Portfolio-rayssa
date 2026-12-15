import { useEffect, useEffectEvent, useRef, useState } from "react";
import { speechText } from "./text";
import { webSpeech } from "./webSpeech";

const idle = { phase: "idle", notice: "" };

export function useVoice(rai, setMessage, { isOpen, isLoading, onQuestion }, provider = webSpeech) {
  const [engine] = useState(provider);
  const [voiceName, setVoiceName] = useState("");
  const [enabled, setEnabled] = useState(false);
  const consent = useRef(false);
  const [state, setState] = useState(idle);
  const active = useRef(null);

  useEffect(() => engine.watchVoices(setVoiceName), [engine]);
  useEffect(() => () => {
    const job = active.current;
    active.current = null;
    job?.cancel();
  }, []);

  function stop(notice = "") {
    const job = active.current;
    active.current = null;
    job?.cancel();
    setState({ phase: "idle", notice });
  }

  // The ref revokes consent immediately, including during native callbacks.
  const modeRef = useRef("off");
  const [mode, setMode] = useState("off");
  function switchMode(next) {
    modeRef.current = next;
    setMode(next);
  }
  function end(notice = "") {
    switchMode("off");
    stop(notice);
  }
  function pause(notice = "") {
    if (modeRef.current !== "off") switchMode("paused");
    stop(notice);
  }
  function resume() {
    if (!isOpen || isLoading || !engine.canListen || !engine.canRead || document.hidden) return;
    switchMode("active");
    dictate("", true);
  }

  const shutdown = useEffectEvent(() => end());
  useEffect(() => {
    if (!isOpen) return;
    const leave = () => shutdown();
    const hide = () => { if (document.hidden) leave(); };
    window.addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hide);
    return () => {
      leave();
      window.removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [isOpen]);

  // Wait for the loudspeaker tail to fade. Use the latest committed history.
  const nextTurn = useEffectEvent(() => {
    if (isOpen && !document.hidden && !isLoading && modeRef.current === "active" && !active.current) {
      dictate("", true);
    }
  });
  useEffect(() => {
    if (mode !== "active" || !isOpen || isLoading || state.phase !== "idle") return;
    const timer = setTimeout(nextTurn, 550);
    return () => clearTimeout(timer);
  }, [mode, isOpen, isLoading, state.phase]);

  // Only the current session may update the transcript or avatar. Some engines
  // dispatch end/error after abort(), even after a new session has started.
  function begin(phase, notice) {
    stop();
    setState({ phase, notice });
    let timer;
    const job = {
      cancel() {
        clearTimeout(timer);
        job.abort?.();
      },
      watch(ms, message) {
        clearTimeout(timer);
        timer = setTimeout(() => job.fail(message), ms);
      },
      finish(message = "") {
        if (active.current !== job) return false;
        clearTimeout(timer);
        active.current = null;
        setState({ phase: "idle", notice: message });
        return true;
      },
      fail(message) {
        if (active.current === job) pause(message);
      },
    };
    active.current = job;
    return job;
  }

  function dictate(draft, automatic = false) {
    if (!engine.canListen) return;
    const job = begin("requesting", "Aguardando microfone…");
    job.watch(45000, "Ditado encerrado. Tente novamente ou digite.");
    try {
      job.abort = engine.listen({
        ready() {
          if (active.current === job) setState({ phase: "listening", notice: "Ouvindo…" });
        },
        partial(text) {
          if (active.current === job) setState({ phase: "listening", notice: "Ouvindo…", preview: text });
        },
        done(text) {
          if (automatic) {
            if (text.length > 4000) return job.fail("Pergunta muito longa. Tente uma frase mais curta.");
            if (modeRef.current === "active" && job.finish() && !document.hidden) onQuestion(text);
            return;
          }
          const value = [draft.trimEnd(), text].filter(Boolean).join(" ");
          if (job.finish(value.length > 4000 ? "Limite de 4.000 caracteres. Revise antes de enviar." : "Revise e envie a mensagem.")) {
            setMessage(value.slice(0, 4000));
          }
        },
        fail: job.fail,
      });
    } catch {
      job.fail("Não foi possível abrir o microfone. Use o teclado.");
    }
  }

  function read(markdown, manual = false, conversation = false) {
    if (!manual && (document.hidden || (conversation && modeRef.current !== "active"))) return false;
    if (!engine.canRead || (!manual && !conversation && !consent.current)) return false;
    const text = speechText(markdown);
    if (!text) {
      stop("Não há texto para ler.");
      return true;
    }
    const job = begin("preparing", "Preparando voz…");
    const stalled = "Leitura interrompida pelo navegador. Use o botão de leitura para tentar novamente.";
    job.watch(12000, stalled);
    try {
      job.abort = engine.read(text, {
        start(phrase) {
          if (active.current !== job) return;
          job.watch(90000, stalled);
          setState({ phase: "speaking", notice: "rAI falando…", phrase });
        },
        boundary(index) {
          if (active.current === job) rai.setSpeechIndex(index);
        },
        pause() {
          if (active.current !== job) return;
          job.watch(12000, stalled);
          setState({ phase: "preparing", notice: "Leitura em pausa…" });
        },
        done: () => job.finish(),
        fail: job.fail,
      });
    } catch {
      job.fail(stalled);
    }
    return true;
  }

  function toggle() {
    consent.current = !consent.current;
    setEnabled(consent.current);
    if (!consent.current) stop();
  }

  return {
    ...state, mode, end, pause, resume, voiceName, enabled, toggle, stop, read, dictate,
    canRead: engine.canRead, canListen: engine.canListen,
    recording: ["requesting", "listening"].includes(state.phase),
    reading: ["preparing", "speaking"].includes(state.phase),
  };
}
