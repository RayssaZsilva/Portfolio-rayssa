# raIA no portfólio

O módulo procedural fica em `src/raia`. O ZIP de referência identifica a demonstração como v1.3. A integração preserva os arquivos originais de malha, materiais, expressões, animações e controle. Em `RaiaAvatar.tsx`, a integração trata o primeiro quadro, a atualização da cena visível e os gestos de toque.

`App.jsx` cria um controlador por montagem. `RaiaAvatar3D.jsx` move a mesma cena entre a apresentação e o cabeçalho do chat. Após o primeiro quadro, o balão permanece clicável enquanto a personagem estiver na página inicial. O IntersectionObserver observa o espaço da personagem e desconta a barra de navegação. Com pelo menos 32% da área visível, a raIA assume o acesso ao chat. Abaixo de 15%, o botão flutuante volta. Entre os limites, o estado anterior permanece. Sem WebGL, o botão continua disponível. O navegador suspende a animação fora da área visível. Em celulares com até quatro núcleos lógicos ou até 4 GB de memória informada pelo navegador, o modo econômico original usa resolução 1x e desliga o Bloom.

## Ferramentas

O endpoint existente recebe a mensagem e o histórico. O Gemini pode responder diretamente ou pedir até quatro chamadas em uma rodada. O servidor valida cada nome e os campos exatos em `backend/portfolio_tools.py`. As ferramentas apenas consultam dados públicos. O segundo pedido ao modelo inclui os resultados e não oferece novas ferramentas.

| Ferramenta | Entrada aceita | Resultado na interface |
| --- | --- | --- |
| oferecer_curriculo | Nenhuma | Download do PDF definido em `src/portfolio.js` |
| consultar_projeto | Título presente em `backend/knowledge/projects.json` | Cartão e acesso à seção de projetos |
| mostrar_competencias | Nenhuma | Competências para o modelo e acesso à seção |
| mostrar_secao | home, sobre, habilidades, projetos ou contato | Link interno validado |

A navegação e o download dependem do clique do visitante. A lista inicial de sugestões também oferece o PDF sem chamar a API. Ao alterar competências, confira a lista em `Skills.jsx` e a ferramenta correspondente.

## Verificação local

Use Node 24 e as dependências do projeto. Execute na raiz do repositório.

```sh
npm run check
npm run lint
npm run build
node --test tests/raia.mjs
backend/venv/bin/python tests/test_portfolio_tools.py
```

Com um servidor local em execução, ajuste BASE_URL para sua porta. Os testes de navegador usam Chromium e Playwright. O teste de integração intercepta a requisição ao Gemini.

```sh
export BASE_URL=http://127.0.0.1:5175
python tests/raia_integration.py
python tests/raia_access.py
python tests/raia_gaze.py
python tests/chat_viewport.py
python tests/responsive.py
python tests/full_width.py
python tests/projects_carousel.py
```

## Validação com Gemini

Configure GEMINI_API_KEY somente no ambiente do backend. Com o frontend conectado ao FastAPI real, teste pedidos indiretos como “Que trabalho dela ajuda alguém a encontrar hospedagem?”, “Posso levar o histórico profissional dela para uma entrevista?” e “Quais linguagens ela conhece?”. Confira o cartão do Achô, o PDF oficial e a seção de competências. Confirme também que uma pergunta ambígua recebe um pedido de esclarecimento e que a conversa mantém o contexto entre mensagens.

## Catálogo de projetos

As fichas em `backend/knowledge/projects.json` registram a finalidade, tipo, tecnologias, recursos, diferencial, status e fontes. Os caminhos em `fontes` são relativos ao repositório indicado ou identificam o cartão original do portfólio. Apenas as fichas com `vitrine` aparecem no carrossel. Para incluir um novo botão no chat, use uma URL conferida em `linkDemo`, `linkGithub` ou `links`. O modelo não define o destino dos botões.

O módulo `project_catalog.py` resolve referências e restringe as fichas enviadas ao Gemini. A aplicação só adiciona metadados de um repositório quando a URL corresponde à ficha. A consulta por nome de repositório e o pedido de inventário também podem recuperar metadados públicos sem ficha. As mensagens recentes preservam os títulos dos cartões para perguntas de continuação.

No MEDBOX, confira a documentação de testes antes de atualizar o estado da montagem física. Nomes parecidos não comprovam que duas aplicações sejam versões do mesmo projeto. Mantenha os campos desconhecidos vazios até confirmação da autora.

## Identidade e compatibilidade

A apresentação usa **raIA**. Os módulos usam `raia` em caminhos e seletores, e `Raia` em tipos e componentes. O catálogo fornece o título oficial às ferramentas. O adaptador de voz usa uma aproximação fonética apenas durante a leitura.

Na primeira abertura em uma mesma origem, `RaiaChat` prioriza `raia-chat-v2`. Se não houver histórico novo, lê a chave anterior e converte as respostas e referências de projetos. A chave antiga só é removida após gravar o histórico válido ou quando o visitante limpa a conversa. O armazenamento do navegador não migra entre domínios.

Para verificar a migração, execute `BASE_URL=http://localhost:5173 python tests/raia_history.py` com Playwright e Chromium.


## Olhar da raIA

O controlador em `src/raia/controllers/gaze.ts` lê o mouse na janela e usa o centro do canvas em coordenadas da tela, tanto na página inicial quanto no chat. Rolagem e redimensionamento invalidam o cálculo. O quadro seguinte lê a posição uma vez, mesmo que vários eventos tenham chegado. A saída da janela e a perda de foco fazem a pose voltar ao repouso.

O controlador de animações suaviza o olhar e limita a rotação do tronco. A rotação manual tem prioridade durante o arraste. A cena desliga o rastreamento fora da tela, em dispositivos apenas de toque e com a preferência de movimento reduzido. O movimento do mouse fora do canvas não aciona a expressão reservada ao contato direto com a personagem.
