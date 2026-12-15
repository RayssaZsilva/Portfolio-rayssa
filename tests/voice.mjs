import test from "node:test";
import assert from "node:assert/strict";
import { speechText, phrases } from "../src/voice/text.js";
import { createRaia } from "../src/raia/controllers/index.ts";

test("Filtra Markdown, imagens, URLs e código, preservando texto e nomes", () => {
  const text = speechText("**Achô** e [MedBox](https://example.org)\n\n`código` ![foto](foto.png)\n\n~~~js\nalert(123)\n~~~\n\nhttps://example.com/abc");
  assert.equal(text, "Achô e MedBox.");
  assert.equal(speechText("www.exemplo.com.br"), "");
});

test("Trechos de leitura preservam a ordem e o conteúdo", () => {
  const text = "O MEDBOX tem quatro compartimentos. Ele emite alertas. ".repeat(12).trim();
  const parts = phrases(text);
  assert(parts.every(part => part.length <= 180));
  assert.equal(parts.join(" "), text);
});

test("A fala acompanha a reprodução sem expirar após quatro segundos", () => {
  const raia = createRaia();
  raia.play("speak", "agent", undefined, "fala longa");
  raia.setSpeechIndex(5);
  raia.tick(15, false);
  assert.equal(raia.get().state, "speaking");
  assert.equal(raia.speechProgress(), 0.5);
  raia.transition("idle");
  assert.equal(raia.speechProgress(), null);
  raia.transition("speaking");
  raia.tick(5, false);
  assert.equal(raia.get().state, "idle");
});

import { selectVoice, webSpeech } from "../src/voice/webSpeech.js";

test("Prioriza voz brasileira natural e evita abrir o microfone com áudio ativo", () => {
  const voices = [
    { name: "Maria Natural", lang: "pt-PT" },
    { name: "Luciana", lang: "pt_BR" },
    { name: "Francisca Natural", lang: "pt-BR" },
  ];
  assert.equal(selectVoice(voices), voices[2]);
  const adult = { name: "Microsoft Antonia", lang: "pt-BR" };
  assert.equal(selectVoice([
    { name: "Francisca Infantil Natural", lang: "pt-BR", default: true },
    { name: "Daniel Natural", lang: "pt-BR" }, adult,
  ]), adult);
  assert.equal(selectVoice([]), undefined);
  const engine = webSpeech({ speechSynthesis: { speaking: true } });
  let warning;
  engine.listen({ fail: message => { warning = message; } });
  assert.match(warning, /Aguarde/);
});

import { pronounce } from "../src/voice/pronunciation.js";

test("Pronúncia pt-BR em frases mistas, compostos e versões", () => {
  assert.equal(pronounce("O MEDBOX 1.0 usa MicroPython no ESP32 e LCD 16×2."),
    "O méd bóks 1 ponto 0 usa máicro páiton no é ésse pê trinta e dois e éle cê dê dezesseis por dois.");
  assert.equal(pronounce("StayFinder com REACT Native, React e Next.js 15.2.1."),
    "stêi fáinder com riéct nêitiv, riéct e nékst jota ésse 15 ponto 2 ponto 1.");
  assert.equal(pronounce("No GitHub, o back-end usa Python v3.12 e FastAPI com Docker."),
    "No guít râb, o béck énd usa páiton versão 3 ponto 12 e fést a pê i com dóquer.");
  assert.equal(pronounce("Frontend em TypeScript, JavaScript e Tailwind CSS. Machine Learning e APIs REST."),
    "frânt énd em táip scrípt, djáva scrípt e têil uínd cê ésse ésse. machín lêrning e a pê is rést.");
  assert.equal(pronounce("MedBox-3D versão 1.02"), "méd bóks três dê versão 1 ponto 0 2");
});

test("Preserva limites Unicode, valores comuns e texto de origem", () => {
  const original = "préReact Reactivo GitHubber APIário _Python nextXjs 3.14, 1.500 e para ti.";
  assert.equal(pronounce(original), original);
  const chat = "**React** e [GitHub](https://github.com) com " + String.fromCharCode(96) + "JS" + String.fromCharCode(96);
  const clean = speechText(chat);
  assert.equal(pronounce(clean), "riéct e guít râb com.");
  assert.equal(clean, "React e GitHub com.");
});

test("Aguarda a liberação do microfone mesmo com cancelamento assíncrono", () => {
  const sessions = [];
  class Recognition {
    start() { sessions.push(this); }
    abort() {}
  }
  const engine = webSpeech({ isSecureContext: true, SpeechRecognition: Recognition });
  const warnings = [];
  const handlers = { fail: message => warnings.push(message) };
  const cancel = engine.listen(handlers);
  cancel();
  engine.listen(handlers);
  assert.equal(sessions.length, 1);
  assert.match(warnings[0], /encerrando/);
  sessions[0].onend();
  engine.listen(handlers);
  assert.equal(sessions.length, 2);
});

test("A raIA mantém sua pronúncia em português", () => {
  assert.equal(pronounce("Sou a raIA."), "Sou a ráia.");
});
