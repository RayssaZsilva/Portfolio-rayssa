# Portfólio v1.9.1 · Prévia

Comparação com a [base 933688b](https://github.com/RayssaZsilva/Portfolio-rayssa/tree/933688b8859a992aa43a783eaecf06aa6dff5050). A versão aguarda aprovação visual.

| Antes | Depois |
|---|---|
| [![Cabeçalho anterior alinhado à esquerda](before-home.jpg)](before-home.jpg) | [![Menu centralizado com Início em destaque](after-home.jpg)](after-home.jpg) |
| [![Foto com fundo sólido e botão anterior](before-about.jpg)](before-about.jpg) | [![Retrato em moldura lilás, texto alinhado e atalho com o rosto da raIA](after-about.jpg)](after-about.jpg) |

[Início em 390 px](home-390.png) · [Minha trajetória em 390 px](about-390.jpg)

As capturas de desktop foram feitas em Chromium a 1440 × 900 com movimento reduzido. A pose da personagem e a hora podem variar. A foto de perfil permanece no arquivo original.

## O que avaliar

- Percorra as cinco seções. O menu indica a posição atual por cor, sublinhado no desktop e atributo `aria-current`. No celular, abra o menu, use Tab e feche com Escape.
- Em “Baixar currículo”, confira o PDF. O botão “Ver projetos” continua apontando para o carrossel.
- Ao sair da área da personagem, use o atalho circular para abrir a conversa. Ao voltar, confira se apenas a personagem e o balão oferecem acesso ao chat.
- Em “Ouvir resposta”, confira a saudação Sulafat armazenada. A geração neural dinâmica permanece desativada.

## Implementação

A miniatura WebP de 160 × 160 veio de uma captura transparente da personagem original. O botão usa uma imagem de 10.604 bytes e o observador de visibilidade existente. A página mantém uma única cena 3D. A navegação agrupa eventos de rolagem por quadro. As oito partículas passaram de 10 para 9 px e de 40% para 30% de opacidade.

Nenhuma dependência foi adicionada. O JavaScript inicial comprimido pelo Vite passou de 164,15 para 164,24 kB. O pacote da personagem manteve 257,67 kB comprimidos. Os tamanhos são medidas do build local.

## Verificações locais

- Build, lint, TypeScript, 23 testes Node e 22 testes Python passaram.
- Em 360, 390, 768, 1024, 1440 e 1920 px, o menu indicou a seção selecionada e o PDF baixado coincidiu com o original. A cena WebGL manteve um único canvas, sem sobreposição com o calendário.
- A verificação automática com axe em 390 e 1440 px não apontou violações nas páginas examinadas. A navegação por teclado incluiu Tab, Enter e Escape.
- Os testes de conversa usaram respostas controladas, com interrupção, retomada, histórico, navegação e falhas. O WAV Sulafat tocou duas vezes no Vite Preview, com as APIs bloqueadas.
- O Chromium utilizou larguras simuladas e WebGL por software. Dispositivos físicos, leitores de tela, outros navegadores e a conversa remota com o Gemini ainda dependem de validação. O Vite continua sinalizando pacotes acima de 500 kB antes da compressão.

## Reproduzir a verificação

Execute `npm run build` e `npm run preview -- --host 127.0.0.1 --port 5197`. Em outro terminal, com Playwright e Chromium instalados, execute `python tests/ui_refinement.py`. O teste usa 360, 390, 768, 1024, 1440 e 1920 px. Defina `AXE_PATH` com o caminho local de axe.min.js para incluir a auditoria automatizada em 390 e 1440 px.

O teste de layout desabilita WebGL para isolar os controles. Use `BASE_URL=http://127.0.0.1:5197 python tests/raia_access.py` para a verificação com a personagem e `BASE_URL=http://127.0.0.1:5197 python tests/sulafat_browser.py` para repetir a saudação com as rotas de API bloqueadas.
