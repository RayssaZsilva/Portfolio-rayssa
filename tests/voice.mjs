import test from "node:test";
import assert from "node:assert/strict";
import { speechText, phrases } from "../src/voice/text.js";
import { createRai } from "../src/rai/controllers/index.ts";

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
  const rai = createRai();
  rai.play("speak", "agent", undefined, "fala longa");
  rai.setSpeechIndex(5);
  rai.tick(15, false);
  assert.equal(rai.get().state, "speaking");
  assert.equal(rai.speechProgress(), 0.5);
  rai.transition("idle");
  assert.equal(rai.speechProgress(), null);
  rai.transition("speaking");
  rai.tick(5, false);
  assert.equal(rai.get().state, "idle");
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
