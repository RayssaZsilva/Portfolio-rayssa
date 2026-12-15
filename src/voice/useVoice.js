import { useEffect, useRef, useState } from "react";
import { speechText } from "./text";
import { webSpeech } from "./webSpeech";

const idle = { phase: "idle", notice: "" };

export function useVoice(rai, setMessage, provider = webSpeech) {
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
        if (active.current === job) stop(message);
      },
    };
    active.current = job;
    return job;
  }

  function dictate(draft) {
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

  function read(markdown, manual = false) {
    if (!engine.canRead || (!manual && !consent.current)) return false;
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
    ...state, voiceName, enabled, toggle, stop, read, dictate,
    canRead: engine.canRead, canListen: engine.canListen,
    recording: ["requesting", "listening"].includes(state.phase),
    reading: ["preparing", "speaking"].includes(state.phase),
  };
}
