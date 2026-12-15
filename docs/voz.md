# Conversa por voz com a rAI

## Como experimentar

1. Abra a Preview HTTPS no Chrome ou Edge atualizado. Abra o chat e toque no microfone. Autorize o acesso e diga “Qual é a finalidade do MedBox?”. A rAI fica atenta. Ao terminar, aguarde o navegador detectar a pausa, revise o texto e envie. O X ou Esc cancela o ditado e preserva o rascunho.
2. Durante a consulta, observe a expressão pensativa. A leitura começa desligada. Use “Ouvir resposta” para ouvir uma mensagem ou “Voz desligada” para ativar a leitura das próximas respostas. A preferência vale nesta sessão da página.
3. Pergunte “E quais tecnologias ele usa?”. Confira o contexto, os gestos e os botões do projeto. Use “Parar” ou Esc durante a leitura. Abrir o microfone também interrompe a voz. Se o motor ainda estiver falando, tente novamente após o aviso.
4. Bloqueie o microfone nas permissões do site e confirme que ainda é possível digitar e enviar. Teste também no celular com o teclado aberto e com movimento reduzido.

## Compatibilidade e privacidade

O adaptador Web Speech usa reconhecimento em português brasileiro em contexto seguro, por até 45 segundos por tentativa. O navegador pode encerrar ao detectar silêncio. Sem reconhecimento, use o ditado do teclado ou digite. Sem síntese, as respostas continuam disponíveis para leitura e tecnologias assistivas. Rede, permissões e políticas do navegador podem limitar ambos os recursos.

O portfólio não grava arquivos de áudio nem os envia ao backend. O navegador ou sistema pode processar áudio e texto nos servidores do próprio fornecedor. A mensagem revisada segue pelo fluxo existente do Gemini após o envio. Nenhum serviço pago adicional foi integrado.

Cada trecho usa pitch 1.3, rate 0.95 e volume 0.85. O motor pode limitar ou ignorar os ajustes. A seleção dá menos prioridade a vozes identificadas como infantis e prioriza pt-BR, nomes associados a vozes femininas e indicações de qualidade natural. Depois tenta outras vozes em português ou solicita pt-BR ao motor padrão. Passe o cursor sobre o controle de voz para consultar o nome quando disponível. Instalar vozes em português do Brasil no sistema e reabrir o navegador pode ampliar as opções. A API não garante gênero, idade, timbre ou naturalidade. O Chromium da validação em nuvem expôs as APIs, mas não enumerou vozes. É preciso avaliar a voz e o microfone no dispositivo real.

## Implementação e testes

O módulo src/voice/webSpeech.js fornece listen, read e watchVoices. Outro provedor pode ser injetado em useVoice mantendo os eventos e as funções de cancelamento. O módulo text.js extrai texto do Markdown e divide a leitura em trechos curtos. A animação acompanha início, pausa, retomada e fim da reprodução. Quando há eventos de posição, eles orientam a boca. Nos demais motores a articulação é rítmica. Não há alinhamento por fonema.

Execute `node --test tests/voice.mjs tests/rai.mjs`. Com o site ativo na porta 5176, execute `python tests/voice_browser.py` com Playwright e Chromium. BASE_URL permite outra origem. Os testes isolam eventos do navegador e respostas HTTP para verificar a interface sem enviar áudio ou consumir cota. A validação de áudio real e do Gemini na Preview é separada.

## Pronúncia técnica

Edite o mapa em `src/voice/pronunciation.js` para acrescentar uma grafia original em minúsculas e a aproximação sonora em português. Cadastre variantes com e sem hífen quando necessário. A expressão mais longa tem prioridade. Para palavras ambíguas, prefira expressões completas como “suporte de TI”, preservando “para ti”.

O adaptador aplica o mapa depois de remover a marcação e antes de dividir a fala em trechos. A mesma voz lê toda a resposta. O histórico, o ditado, os cartões e o texto visível conservam a grafia original. Versões explícitas como v1.4 e números após tecnologias como Python 3.12 recebem a palavra “ponto” entre componentes. Valores comuns fora desse contexto ficam intactos.

Para revisar a pronúncia, compare a leitura de “O MedBox 1.0 usa MicroPython no ESP32” e “O frontend usa React Native e TypeScript” em cada dispositivo. Os testes verificam o texto enviado ao motor. A pronúncia final varia conforme a voz instalada.
