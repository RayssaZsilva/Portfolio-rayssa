# Histórico da raIA

## Portfólio 1.9.1 — Prévia

- Menu centralizado com indicação da seção ativa e ordem de tabulação do menu móvel corrigida.
- Retrato original em “Minha trajetória”, partículas mais suaves e acesso direto ao PDF em “Baixar currículo”.
- Miniatura estática da raIA no botão flutuante. [Comparação visual](docs/evolucao/v1.9.1/README.md).

## 1.9 — Biblioteca e cache de voz

Leitura com biblioteca pública, IndexedDB, controle de cota e fallback para Web Speech. A saudação Sulafat foi gerada uma vez e pode ser ouvida sem novas chamadas ao Gemini TTS. A geração dinâmica permanece desativada. Veja o [relatório técnico](docs/voz-neural.md).

## 1.8 — Identidade oficial

- A assistente passa a se chamar **raIA**, união de Rayssa e Inteligência Artificial. A mudança inclui o site, o currículo, a apresentação no Gemini, o catálogo e a leitura em voz alta.
- O chat migra o histórico local e os cartões de projeto no mesmo navegador e origem. A migração mantém as mensagens escritas pelo visitante.
- A API continua usando `/api/chat` e `/api/health`. A versão do backend é independente da versão da personagem.

## 1.8 — Conversa contínua

- O visitante pode conversar por voz, pausar, retomar, interromper uma resposta ou encerrar a escuta. O modo de texto oferece leitura por mensagem e ditado individual.
