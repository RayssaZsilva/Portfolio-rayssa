# Arquivo de versões

[Histórico visual](../../README.md#evolução-do-portfólio) · [Inventário dos 60 deployments](deployments.csv) · [Releases](https://github.com/RayssaZsilva/Portfolio-rayssa/releases)

O inventário cobre os registros disponíveis na API de deployments do GitHub até o commit `3665a58`, antes da documentação deste arquivo. A integração Vercel registrou 34 publicações em produção e 26 Previews. Cada linha contém o primeiro status de sucesso daquele deployment em UTC, o ambiente, o SHA completo, o identificador no GitHub e a URL individual. A hora do commit, a data da tag e a criação da Release podem divergir. Por exemplo, a v1.0 foi publicada em 28/07/2026 e recebeu a tag em 30/07/2026.

As consultas anônimas aos 60 endereços foram bloqueadas pelo proxy antes de chegar à Vercel. O status histórico comprova o deploy à época. Não foi possível conferir os controles de acesso ou retenção no painel da Vercel. Um deploy pode ser protegido, expirar ou ser removido. A URL principal acompanha a produção atual.

## Como localizar cada etapa

| Referência | O que preserva |
|---|---|
| `portfolio-inicial` | Primeiro commit, `30959f7`. O dia de publicação em UTC é 12/07/2026. |
| `v1.0` | Tag original e mesmo commit da branch `portfolio-v1`, `b426373`. |
| `rai-v1.0.0`, `rai-v2.0.0`, `rai-v2.1.0` | Tags originais do chatbot. A pré-release 2.1 aponta para `86ed960`. A integração em produção ocorreu em `918e97b`. A branch `feature/rai-2.1` continuou até `39791a1` e contém trabalho fora da main. |
| `portfolio-pre-raia-3d` | Merge `49c2e24` da branch `fix/mobile-responsiveness`, cuja ponta era `9cc798e`. É o pai direto da primeira integração 3D em `4b5bb6a`. |
| `feature/rai-3d-integration` | Desenvolvimento da raIA. A Preview da saudação está em `3665a58`. A versão da assistente tem sequência própria. |

As duas tags descritivas foram criadas retrospectivamente. Para uma nova versão estável, identifique o SHA exato do deploy de produção validado, crie uma tag anotada de portfólio e publique uma Release apontando para essa tag. Registre a data UTC do deploy, o link de código, a captura e o que mudou. Preserve as tags anteriores sem movê-las. Use uma pré-release para candidatos que ainda não chegaram à produção.

## Reconstruir sem alterar a produção

Em uma cópia local do repositório, abra uma pasta separada para a tag desejada. Exemplo para o coelho 3D com o chatbot de texto.

```sh
git fetch origin --tags
git worktree add --detach ../portfolio-coelho portfolio-pre-raia-3d
cd ../portfolio-coelho
npm ci --ignore-scripts
npm run build
npm run preview -- --host 127.0.0.1
```

Os builds de `portfolio-pre-raia-3d` e `v1.0` passaram com esses comandos. Para `portfolio-inicial`, use `npm ci --ignore-scripts --legacy-peer-deps` devido ao lockfile antigo. As três capturas usam Chromium em 1440 × 900. Recursos externos podem variar. Na captura pré-raIA, o arquivo de iluminação do Drei foi servido localmente a partir do [recurso original](https://github.com/pmndrs/drei-assets/blob/456060a26bbeb8fdf79326f224b6d99b8bcce736/hdri/potsdamer_platz_1k.hdr), conferido pelo identificador Git `e3121c15c238c9c26a9df0d83b00c171cb2e1598`. O código histórico permaneceu intacto.

O servidor local demonstra a interface. As APIs históricas e a disponibilidade de modelos externos exigem validação própria. Se um deployment desaparecer, uma alternativa é reconstruir a interface em uma Preview isolada a partir da tag, com credenciais de produção ausentes e sem associar o domínio principal. Antes de disponibilizá-la, confira dependências, licenças de recursos, dados pessoais e limites gratuitos. A nova URL e a data devem ser identificadas como reconstrução.
