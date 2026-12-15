import { pronounce } from "./pronunciation.js";
import { phrases } from "./text.js";

const language = "pt-BR";
const speechErrors = {
  "not-allowed": "Microfone bloqueado. Permita o acesso no navegador ou digite.",
  "service-not-allowed": "Ditado bloqueado pelo navegador. Use o teclado.",
  "audio-capture": "Microfone indisponível. Confira o dispositivo ou digite.",
  "no-speech": "Não ouvi sua voz. Tente novamente ou digite.",
  "network": "Falha na conexão do ditado. Tente novamente ou digite.",
  "language-not-supported": "Ditado em português indisponível. Use o teclado.",
};

export function selectVoice(voices) {
  const score = voice => {
    const tag = voice.lang.replace("_", "-").toLowerCase();
    const female = /francisca|luciana|antonia|antônia|brenda|giovanna|yara|isabela|elo[ií]sa|raquel|leila|juliana|v[oó]z feminina|maria|fernanda|vitória|vitoria|camila|thalita|hel(o|ô)isa|let[ií]cia|female/i.test(voice.name);
    const natural = /natural|neural|premium|enhanced|aprimorada/i.test(voice.name);
    const child = /child|kids?|infantil|criança/i.test(voice.name);
    return (tag === "pt-br" ? 20 : 0) + (female ? 4 : 0) + (natural ? 2 : 0)
      + Number(!!voice.default) - (child ? 8 : 0);
  };
  return voices.filter(v => /^pt(?:[-_]|$)/i.test(v.lang)).sort((a, b) => score(b) - score(a))[0];
}

export function webSpeech(browser = window) {
  const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
  const synth = browser.speechSynthesis;
  const canRead = !!(synth && browser.SpeechSynthesisUtterance);
  const canListen = !!(browser.isSecureContext && Recognition);

  let recognition = null;
  function listen({ ready, partial, done, fail }) {
    // abort() can return before the native microphone is released.
    if (recognition) {
      fail("O microfone ainda está encerrando. Aguarde um instante e tente novamente.");
      return;
    }
    // Some engines stop asynchronously after cancel().
    if (synth?.speaking || synth?.pending) {
      fail("Aguarde a voz parar e toque no microfone novamente.");
      return;
    }
    const mic = new Recognition();
    mic.lang = language;
    mic.continuous = false;
    mic.interimResults = true;
    mic.maxAlternatives = 1;
    let final = "";
    mic.onstart = ready;
    mic.onresult = event => {
      const results = Array.from(event.results);
      final = results.filter(result => result.isFinal).map(r => r[0].transcript).join(" ").trim();
      partial(results.map(r => r[0].transcript).join(" ").trim());
    };
    mic.onerror = event => fail(speechErrors[event.error] || "O ditado falhou. Use o teclado.");
    mic.onend = () => {
      if (recognition !== mic) return;
      recognition = null;
      if (final) done(final);
      else fail(speechErrors["no-speech"]);
    };
    recognition = mic;
    try {
      mic.start();
    } catch (error) {
      recognition = null;
      throw error;
    }
    return () => {
      try { mic.abort(); } catch { /* The browser already ended capture. */ }
    };
  }

  function read(text, { start, boundary, pause, done, fail }) {
    const voice = selectVoice(synth.getVoices());
    const queue = phrases(pronounce(text));
    let current;
    let cancelled = false;
    const play = () => {
      if (cancelled) return;
      if (!queue.length) return done();
      const phrase = queue.shift();
      const audio = new browser.SpeechSynthesisUtterance(phrase);
      current = audio;
      audio.lang = voice?.lang || language;
      if (voice) audio.voice = voice;
      audio.rate = 0.95;
      audio.pitch = 1.3;
      audio.volume = 0.85;
      audio.onstart = audio.onresume = () => start(phrase);
      audio.onboundary = e => boundary(e.charIndex);
      audio.onpause = pause;
      audio.onend = () => {
        if (cancelled || current !== audio) return;
        if (queue.length) pause();
        play();
      };
      audio.onerror = () => fail("Leitura indisponível. Confira as vozes em português do dispositivo.");
      try {
        synth.speak(audio);
      } catch {
        fail("Não foi possível iniciar a leitura. A resposta continua no chat.");
      }
    };
    play();
    return () => {
      cancelled = true;
      synth.cancel();
    };
  }

  return {
    canRead, canListen, listen, read,
    watchVoices(update) {
      if (!canRead) return;
      const refresh = () => update(selectVoice(synth.getVoices())?.name || "");
      synth.addEventListener?.("voiceschanged", refresh);
      refresh();
      return () => synth.removeEventListener?.("voiceschanged", refresh);
    },
  };
}
