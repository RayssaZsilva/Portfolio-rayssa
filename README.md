<h1 align="center">
<img src="https://img.icons8.com/?size=100&id=o9fRvJWQA1ch&format=png&color=000000" width="90" alt="Logo Portfólio"/>
<br>
Meu Portfólio
</h1>

<h3 align="center">
Um portfólio moderno e responsivo desenvolvido para apresentar minha trajetória, habilidades, projetos e formas de contato.
</h3>

A **raIA** une Rayssa e Inteligência Artificial. Ela usa Gemini para explicar projetos, apresentar competências e ajudar na navegação. Experimente perguntar “raIA, como funciona o MedBox?” e depois “Quais tecnologias ele usa?”.

![Portfólio de Rayssa com a raIA](./public/preview/preview.png)

[Arquitetura e ferramentas](docs/raia-3d.md) · [Voz e privacidade](docs/voz.md) · [raIA 1.9 e validação da voz neural](docs/voz-neural.md) · [Alterações](CHANGELOG.md)

---
<h1>
<img src="https://img.icons8.com/?size=100&id=ZtLgUqs1Z5TR&format=png&color=000000" width="40"/>
   Sobre o Projeto
</h1>

Este projeto foi desenvolvido com o objetivo de reunir minhas principais informações profissionais em um único lugar.

No portfólio é possível conhecer um pouco sobre minha trajetória, visualizar meus projetos, acessar minhas redes sociais, explorar minhas habilidades técnicas e navegar por uma interface moderna, responsiva e interativa.

---
<h1>
  <img src="https://img.icons8.com/?size=100&id=43163&format=png&color=000000" width="50"/>
 Funcionalidades 
</h1>

- Página inicial com apresentação pessoal
- Sobre mim
- Exibição dos principais projetos
- Tecnologias e habilidades
- raIA v1.9, assistente 3D interativa com conversa por texto e voz
  - Na saudação, “Ouvir resposta” reproduz o arquivo Sulafat da biblioteca. A geração neural dinâmica permanece desativada. A Web Speech API mantém a leitura das demais respostas nos navegadores compatíveis.
- Links para GitHub, LinkedIn e outras redes
- Layout responsivo para desktop e dispositivos móveis
- Interface moderna com animações

---

<h1>
<img src="https://img.icons8.com/?size=100&id=vEVgNpTysT4r&format=png&color=000000" width="40" alt="Tecnologias"/>
Tecnologias
</h1>

- React
- Vite
- JavaScript
- HTML5
- CSS3
- Three.js
- React Three Fiber
- React Drei
- Framer Motion
- Git
- GitHub

---

<h1>
<img src="https://img.icons8.com/?size=100&id=muH3OdRr6rwO&format=png&color=000000" width="60" alt="Estrutura"/>
Estrutura do Projeto
</h1>

```text
Portfolio-rayssa/
│
├── public/
│ └── models/
│
├── src/
│ ├── assets/
│ ├── components/
│ ├── App.jsx
│ ├── main.jsx
│ └── index.css
│
├── package.json
├── vite.config.js
└── README.md
```

---

<h1>
<img src="https://img.icons8.com/?size=100&id=108811&format=png&color=000000" width="60" alt="Executar"/>
Como executar
</h1>

Clone o repositório:

```bash
git clone https://github.com/RayssaZsilva/Portfolio-rayssa.git
```

Entre na pasta:

```bash
cd Portfolio-rayssa
```

Para executar a raIA localmente, use Node 24 e Python 3.12. Em um terminal, crie o ambiente do backend e instale as dependências.

```bash
python -m venv backend/venv
backend/venv/bin/python -m pip install -r requirements.txt
```

Defina `GEMINI_API_KEY` apenas no ambiente do servidor ou em `backend/.env`. Mantenha esse arquivo fora do Git. Em seguida, inicie a API.

```bash
backend/venv/bin/python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

No Windows, use `backend/venv/Scripts/python.exe` no lugar de `backend/venv/bin/python`. Em outro terminal, na raiz do projeto, instale as dependências do frontend.

```bash
npm ci
```

Execute o projeto:

```bash
npm run dev
```

Abra no navegador:

```
http://localhost:5173
```

---

<h1>
<img src="https://img.icons8.com/?size=100&id=Y0rDQr2XKxeE&format=png&color=000000" width="60"/>
Roadmap
</h1>

<h1>
  <img src="https://img.icons8.com/?size=100&id=HxdOcoesMKEc&format=png&color=000000" width="30">
   Versão 1.0
</h1>

- [x] Página inicial
- [x] Seção Sobre Mim
- [x] Projetos
- [x] Tecnologias
- [x] raIA 3D
- [x] Responsividade
- [x] Animações
- [x] Deploy na Vercel

<h1>
  <img src="https://img.icons8.com/?size=100&id=54909&format=png&color=000000" width="30">
  Versão 2.0 em andamento
</h1>

- [ ] Tema claro/escuro
- [ ] Internacionalização (PT/EN)
- [ ] Blog pessoal
- [ ] Mais animações
- [ ] Melhorias de acessibilidade
- [ ] Novos projetos

---

<h1>
<img src="https://img.icons8.com/?size=100&id=cPZ9hSgTZe1H&format=png&color=000000" width="60"/>
Desenvolvedora
</h1>

**Rayssa Cardoso**

Estudante de Ciência da Computação, apaixonada por tecnologia, desenvolvimento web e criação de interfaces modernas.

- GitHub: https://github.com/RayssaZsilva
- LinkedIn: Rayssa Silva
- Portfólio: https://portfolio-rayssa.vercel.app

---

<h1>
<img src="https://img.icons8.com/?size=100&id=66302&format=png&color=000000" width="60"/>
Licença
</h1>

Este projeto foi desenvolvido para fins de estudo, aprendizado e composição de portfólio.

Os ícones de projetos e redes sociais em `public/icons` são do [Icons8](https://icons8.com/). A fonte Outfit v15 é distribuída localmente pelo Fontsource sob a licença OFL.
