# Auditoria de produção do portfólio e da raIA

**Parecer — aprovado com ressalvas para avaliação em Preview.** Recomendo manter a publicação em produção pendente até validar o Gemini real, o custo do 3D em aparelhos físicos, os links externos e as cotas do provedor. Não houve autorização de merge ou alteração da infraestrutura de produção.

A auditoria partiu do commit `094fdad` da branch de integração. O teste local usou a saída de produção do Vite, com Chromium 156 e renderização WebGL 2 por software (ANGLE/SwiftShader). Um teste separado usou Firefox ESR 153.8. As medições são de laboratório, sem dados de visitantes reais.

## Segurança

| Verificação | Resultado e correção |
| --- | --- |
| Segredos | Busca por padrões nos arquivos atuais, no build e nos objetos de 56 commits disponíveis localmente. Nenhuma credencial reconhecida. A leitura de GEMINI_API_KEY está restrita ao servidor. A varredura não certifica o conteúdo de ambientes externos. |
| Dependências | O npm audit apontou 10 pacotes afetados, incluindo dependentes de cross-spawn e minimatch. O lock atualizado usa cross-spawn 7.1.2 e minimatch 11.0.13. O pip-audit apontou seis registros em dois pacotes, incluindo um identificador repetido. Os dois arquivos de requisitos agora usam certifi 2026.10.18 e pyasn1 0.6.5. A nova auditoria não identificou vulnerabilidades conhecidas. O pip check passou. |
| Origem e entradas | O CORS usa lista explícita, sem credenciais ou curinga. O chat rejeita chamadas cross-site de origens não cadastradas, formatos diferentes de JSON, corpo acima de 512 KiB, campos extras, tipos incorretos e títulos acima de 100 caracteres. Mantidos os limites de 4.000 caracteres por mensagem, 20 mensagens e quatro projetos por turno. A validação não ecoa o conteúdo enviado. |
| Consumo de API | Adicionados limites em janela móvel de 60 segundos para as duas rotas de chat, com 20 requisições por endereço visto pelo servidor e 120 por processo. Retorno HTTP 429 com indicação de nova tentativa. Os limites não são compartilhados entre instâncias e reiniciam em partidas a frio. Clientes atrás de um mesmo proxy podem compartilhar limite. |
| Ferramentas | O servidor limita a quatro chamadas por rodada, valida argumentos e escopo, desabilita execução automática pelo SDK e não aceita caminhos, URLs ou comandos do modelo. Apenas os cartões locais oferecem navegação, currículo e links. A resposta Markdown do modelo não cria links clicáveis nem carrega imagens. |
| Injeção de instruções | As instruções agora tratam inclusive respostas antigas enviadas pelo navegador como contexto não confiável. Os testes rejeitam ferramentas desconhecidas, parâmetros extras, destinos inválidos e projetos fora do escopo. Essas barreiras protegem as ações. O texto livre do modelo ainda pode conter erros ou ser influenciado pela entrada. |
| Privacidade | O histórico continua no armazenamento local do navegador e pode ser limpo no chat. O site não armazena gravações. A Web Speech API pode usar servidores do navegador ou do sistema operacional. |

O controle por processo não é autenticação nem uma cota financeira. Antes de produção, conferir como o ambiente identifica o cliente e definir na Vercel ou no provedor uma cota compartilhada e alertas de consumo adequados ao tráfego. Nenhuma configuração externa foi alterada.

## Conteúdo e Gemini

O currículo, o perfil local, as seções públicas e o catálogo foram confrontados. O nome do curso de Power BI foi corrigido para “Análise de Dados no Power BI”. O prompt recebeu os dois cursos de IA, as cargas horárias e os cargos e períodos do currículo, sem inferir certificações profissionais ou emprego atual. As referências históricas ao nome anterior permanecem apenas para compatibilidade e testes de migração.

Foram verificados o contexto enviado em cinco perguntas de recrutamento sobre experiência, formação, cursos de IA, Power BI e Node.js, a seleção do MedBox sem projetos indevidos, a continuação sobre tecnologias e montagem física, a mudança para Izipis, as comparações e as categorias acadêmica, móvel e de hardware. Os testes com modelo substituído verificam o contexto e os resultados das ferramentas. Não avaliam a qualidade das respostas reais do Gemini.

## Desempenho e recursos

A fonte Outfit v15 e os oito ícones existentes passaram a ser servidos localmente, eliminando falhas de certificado observadas nos hosts externos deste ambiente. Imagens abaixo da dobra usam carregamento adiado. O carrossel para de solicitar quadros fora da tela. O controlador 3D evita reativar a renderização quando a cena está inativa. Modelo, materiais, resolução, expressões e layout foram preservados.

O Vite gerou cerca de 161 kB de JavaScript inicial e 258 kB para o módulo 3D assíncrono, ambos com gzip. Há aviso de blocos acima de 500 kB sem compressão. O antigo arquivo do coelho ocupa 8,6 MiB na pasta pública, mas não é solicitado pela página. Foi mantido para não invalidar um possível endereço anterior.

### Lighthouse 13.8

| Cenário | Desempenho | Acessibilidade | Boas práticas | SEO | FCP | LCP | CLS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mobile com WebGL, inicial | 40 | 94 | 96 | 83 | 1,5 s | 12,5 s | 0 |
| Mobile com WebGL, após correções | 46 | 100 | 100 | 100 | 0,8 s | 6,5 s | 0 |
| Desktop com WebGL, nova tentativa | 52 | 100 | 100 | 100 | 0,2 s | 2,0 s | 0 |
| Desktop sem WebGL | 99 | 100 | 100 | 100 | 0,2 s | 0,9 s | 0 |
| Mobile sem WebGL | 64 | 100 | 100 | 100 | 0,8 s | 4,2 s | 0 |

As duas medições móveis com WebGL ultrapassaram a janela de coleta. Os números são parciais. O bloqueio total simulado chegou a 162.260 ms após as correções. A execução desktop com WebGL inicialmente parou de responder. Uma segunda execução com espera ampliada para 90 segundos retornou dados parciais, com 78.640 ms de bloqueio simulado. Os resultados sem WebGL isolam a interface alternativa e não representam o uso da personagem. A carga da máquina variou durante as medições. A rodada móvel com WebGL precedeu o último ajuste de nomes acessíveis. A verificação com axe e as duas medições sem WebGL já incluíram esse ajuste. Não se pode atribuir a diferença de pontuação a uma otimização específica.

### Memória e renderização

Em uma janela de 5,4 segundos com a cena visível, o contador WebGL registrou 1.616 chamadas de desenho. Fora de vista, foram zero em 5 segundos. O processo de GPU por software consumiu em média 167,8% e 19,4% de um núcleo de CPU, respectivamente. O processo de renderização do navegador consumiu 5,9% e 12,6%. Essas medidas incluem o restante da página. Não são uso de uma placa gráfica física ou medições de VRAM.

Após coleta de lixo, o heap JavaScript foi de 9,7 MiB antes da abertura e de 10,5, 11,6 e 11,8 MiB após dois, quatro e seis ciclos de abrir e fechar. Após o aquecimento, os contadores permaneceram em um canvas, 688 nós e 404 ouvintes. Não houve multiplicação da cena. A amostra curta não exclui vazamento lento. Repetir em sessão prolongada com GPU física.

## Testes e pendências

- **39 testes aprovados**, sendo 23 em Node e 16 em Python. A instalação limpa com npm ci passou no lint, na verificação TypeScript e no build. A saída de produção foi idêntica à usada nas verificações finais. As suítes de navegador foram executadas separadamente.
- Foram corrigidos nomes acessíveis de controles, alternativas para imagens decorativas, a referência a um favicon inexistente e a resposta inválida de robots.txt. A interface visual permanece a mesma.
- Chromium com WebGL para o avatar, foco, gestos, rolagem, cursor, navegação e download. O PDF baixado foi comparado byte a byte ao arquivo público. Verificações de layout com WebGL desativado incluíram larguras entre 320 e 1.920 px e teclado virtual simulado com área visível de 300 px. O axe não apontou violações nas verificações automatizadas das telas inicial e de chat em 390 px sem WebGL. Isso não equivale a uma certificação de acessibilidade.
- Firefox ESR em modo sem interface gráfica abriu as cinco seções e o diálogo com campo de texto, sem estouro horizontal. O navegador não disponibilizou a conversa contínua nesse teste. Não houve validação de voz ou de aceleração gráfica no Firefox.
- Eventos simulados de ditado, permissão negada, silêncio, pausa, retomada, interrupção, contexto, encerramento e saída da página. O dicionário foi verificado com termos técnicos, siglas e versões. A API local sem chave retornou erro visível e o teste de espera restaurou o texto após cerca de 35 segundos sem duplicar o envio.
- Nenhuma exceção de página ou erro de console na amostra de seis ciclos. Não houve erro de console no Lighthouse móvel após servir os recursos localmente.
- De 21 destinos públicos distintos, 10 links do GitHub responderam HTTP 200. A rede não permitiu confirmar seis destinos Vercel, GitHub Pages, Wokwi, LinkedIn, Instagram e WhatsApp. O proxy também recusou a consulta à API da Preview. Uma resposta bloqueada pela rede não prova que o destino esteja indisponível.

### Critérios para liberar produção

1. Testar na Preview com Gemini real, inclusive “Ela tem certificação em Power BI?”, “Qual era a função dela na TRISTAR?”, “O MedBox já foi montado?” e “E quais tecnologias ele usa?”. Conferir as respostas e os cartões contra o currículo e o catálogo. Confirmar com Rayssa o semestre atual e a validade das informações que mudam com o tempo.
2. Testar Chrome e Edge com microfone e alto-falantes físicos, Android e Safari no iPhone. Conferir pronúncia, eco, retorno da escuta, permissão negada, indicador de captura ao sair, teclado, foco e leitura por tecnologia assistiva.
3. Repetir o Lighthouse com aceleração gráfica real, conferir fluidez e aquecimento em aparelho de entrada, consumo de memória em uso prolongado e desempenho com rede móvel. Investigar qualquer travamento reproduzível antes de liberar.
4. Abrir os 11 destinos pendentes, verificar a configuração do Gemini no ambiente de destino e confirmar cotas, limites por origem e monitoramento. Não incluir segredos no frontend ou no repositório.
