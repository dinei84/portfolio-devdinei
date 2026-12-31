# Portfólio DevDinei

Portfólio do Dinei. As páginas de apresentação são estáticas: página principal sobre o Dinei, lista de projetos, páginas de case e um protótipo interativo por projeto, com a aparência do sistema real e dados fictícios. O blog é escrito num painel com login e servido pelo servidor.

## Stack

- [Astro](https://astro.build) (site estático) com React só nos protótipos
- Servidor Node (`@astrojs/node`) e PostgreSQL só para o blog e a área `/admin`
- [Tiptap](https://tiptap.dev) no editor de textos, carregado só no painel
- TypeScript em modo `strict`
- Tailwind CSS 4 com os tokens do design (`src/styles/tokens.css`)
- Fontes servidas pelo próprio site (`@fontsource-variable`, sem CDN): Bricolage Grotesque nos títulos, Inter no texto, JetBrains Mono em código, e as fontes de cada sistema só no protótipo dele
- Vitest + Testing Library
- ESLint + Prettier

## Rotas

| Rota                 | Conteúdo                                          |
| -------------------- | ------------------------------------------------- |
| `/`                  | Página principal: sobre o Dinei                   |
| `/projetos`          | Lista de projetos                                 |
| `/cases/<slug>`      | Página de case (sem JS)                           |
| `/prototipos/<slug>` | Protótipo em tela cheia                           |
| `/blog`              | Textos publicados, com filtro por tema (servidor) |
| `/blog/<slug>`       | Um texto (servidor)                               |
| `/admin`             | Painel, só com login (rota do servidor)           |

São 14 páginas estáticas. Slugs: `dipdv`, `livraria-missional`, `gamefamily`, `audiobook`, `game-time`, `erp-fretes`.

## Comandos

Requer Node.js 22.23.4 ou mais novo (versão do CI em `.nvmrc`).

| Comando                 | O que faz                                                                                                                                                                                           |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm install`           | Instala as dependências                                                                                                                                                                             |
| `npm run dev`           | Servidor local em `localhost:4321`                                                                                                                                                                  |
| `npm run build`         | Gera o site estático em `dist/`                                                                                                                                                                     |
| `npm run preview`       | Serve o `dist/` localmente                                                                                                                                                                          |
| `npm test`              | Roda os testes (Vitest)                                                                                                                                                                             |
| `npm run lint`          | ESLint e checagem de formatação (Prettier)                                                                                                                                                          |
| `npm run format`        | Formata o código com Prettier                                                                                                                                                                       |
| `npm run check`         | `astro check` (tipos e templates)                                                                                                                                                                   |
| `npm run verify:dist`   | Confere as 14 rotas, `lang="pt-BR"`, cases sem JS de framework, avisos, contatos aprovados e ausência de recursos externos no `dist/`                                                               |
| `npm run size`          | Mede o JS de cada vislumbre em gzip e falha se o exclusivo passar de 50 KB ou se a referência passar do teto                                                                                        |
| `npm run verify:ui`     | Abre o `dist/` no Chrome: rolagem em 360/768/1024/1440 px, regras WCAG A/AA do axe nos dois temas, foco visível, reinício dos protótipos, erros no console e nenhum acesso à rede                   |
| `npm run verify:auth`   | Sobe o servidor de produção num banco temporário e confere o login: acesso sem sessão, CSRF, limites, cookies, o fluxo completo no Chrome e o blog: escrever, publicar, ler e tentar injetar código |
| `npm start`             | Roda o servidor de produção (`dist/`), lendo o `.env`                                                                                                                                               |
| `npm run auth:preparar` | Cria o `.env` com segredos aleatórios                                                                                                                                                               |
| `npm run db:migrar`     | Aplica as migrações de `db/migrations/`                                                                                                                                                             |
| `npm run admin:senha`   | Cria o admin ou troca a senha dele, e encerra as sessões                                                                                                                                            |
| `npm run previews`      | Faz o build e refaz as imagens dos projetos (`src/assets/previews/`), fotografando os próprios protótipos                                                                                           |

Mudou a aparência de um protótipo? Rode `npm run previews` e depois `npm run build`: a página principal, a lista de projetos e os cases usam essas imagens. `previews` e `verify:ui` precisam do Chrome ou do Chromium instalado (ou de `CHROME_PATH`).

## Peso do JS por vislumbre

`npm run size` faz um build de medição numa pasta temporária: o mesmo site, mais uma página de referência que não vai para o ar (`scripts/size/referencia.astro`, com o contador de exemplo). Para cada `/prototipos/<slug>`, soma os scripts, as ilhas e os imports, inclusive os carregados sob demanda.

- **Total:** todo o JS da página em gzip.
- **Exclusivo:** só o que a página de referência não carrega. O runtime do React, o `PrototypeShell` e o `InfoTip` ficam fora. O limite é 50 KB (1 KB = 1.024 bytes).
- **Referência:** o JS que é descontado de todos (contador, `PrototypeShell`, `InfoTip` e scripts do layout), sem o runtime do React. Tem teto de 7,5 KB, para uma biblioteca posta ali não sumir da conta. A divisão dos arquivos do build também muda esse valor, mesmo sem código novo. O teto é `REFERENCE_LIMIT_BYTES`, em `scripts/size/measure.mjs`; aumentar exige mudar também o teste e explicar no PR.
- **Pendente:** a página ainda mostra o contador de exemplo. Não falha.

O contador (`src/prototypes/counter/`) precisa continuar no repositório mesmo depois que nenhuma página o usar, porque é ele que define o que é compartilhado.

## CI

Todo PR roda lint, `astro check`, testes, build, `verify:dist`, `size`, `verify:ui` e `verify:auth` no GitHub Actions.

## Login do admin

Primeira vez, com o Docker ligado:

```bash
npm run auth:preparar
docker compose up -d --wait
npm run db:migrar
npm run admin:senha
```

Depois, `npm run dev` e abra `/admin/`. Sem `SMTP_URL` no `.env`, o código aparece no terminal do servidor (só em desenvolvimento; em produção o login falha sem SMTP). Não há cadastro público: conta só nasce pelo terminal.

**Fluxo:** e-mail e senha → código de 6 dígitos por e-mail → sessão. As regras ficam em `src/server/auth/service.ts`, sem depender de HTTP; `src/middleware.ts` protege as rotas.

| Risco                           | Defesa                                                                                                                                                                  |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Banco vazado                    | Senha em argon2id (64 MiB, 3 passadas) com sal único; código guardado como HMAC; IP e e-mail dos limites também em HMAC                                                 |
| Roubo do token por script (XSS) | JWT em cookie `HttpOnly`, nunca em `localStorage` nem no cabeçalho `Authorization`; CSP que só aceita o script do tema (e, na tela do editor, arquivos do próprio site) |
| CSRF                            | Cookies `SameSite=Strict`, conferência de `Origin` e `Sec-Fetch-Site`, token no formulário; vale para todo POST em `/admin`                                             |
| Força bruta                     | Por IP e conta (5 em 15 min), por IP (20 em 15 min) e por conta (50 por hora); código com 5 tentativas, 10 minutos e uso único; 8 e-mails por hora                      |
| Descobrir se um e-mail existe   | Mesma resposta e mesma conta de hash nos dois casos                                                                                                                     |
| Token copiado                   | Sessão conferida no banco a cada acesso: sair encerra na hora; 30 minutos parada ou 8 horas no total                                                                    |
| Rota nova esquecida aberta      | Tudo em `/admin` exige sessão, menos as rotas da lista `SEM_SESSAO`                                                                                                     |

**Limites conhecidos:** quem invadir o e-mail e souber a senha entra; um aplicativo autenticador ou passkey seria mais forte. Alguém com muitos IPs pode gastar o limite por conta e atrasar um login novo em até 1 hora (sessões abertas não são afetadas).

**Em produção:** o passo a passo para uma VPS no Google Cloud está em [`deploy/README.md`](deploy/README.md). Em outro lugar: hospedagem que rode Node (o GitHub Pages não serve), `SITE_URL` em https, `AUTH_SECRET` próprio, SMTP e `PROXY_HOPS` igual ao número de proxies na frente do servidor. Com o valor errado, o limite por IP conta o proxy no lugar do visitante.

## Blog

No painel, **Novo texto** abre o editor visual. Ele salva sozinho; só **Publicar** muda o site. Um texto no ar que recebe mudanças continua como estava até publicar de novo, e o endereço não muda com o título.

- `src/server/blog/service.ts`: regras e banco (`db/migrations/002_textos.sql`). O site lê só a coluna `publicacao`, uma cópia feita ao publicar.
- `src/lib/texto.ts`: o texto é guardado como documento (JSON) e vira HTML por uma lista do que pode sair. O que está fora da lista some, então HTML colado ou forjado não chega à página.
- `src/lib/editor.ts`: o editor. `src/styles/texto.css` vale no editor, na prévia e no site.
- Temas: `TEMAS` em `src/lib/blog.ts`.

**Imagens** entram por endereço `https://`. O site de origem vê o IP de quem lê e pode tirar a imagem do ar; nesse caso ela some da página. Confira se você pode usar a imagem.

## Ideias (agente de pesquisa)

No painel, **Ideias** guarda os assuntos de interesse e tem o botão **Buscar artigos**. A busca roda no servidor, leva alguns minutos e mostra sugestões com resumo, link e um ângulo para o texto. O agente só sugere: **Escrever sobre isto** cria um rascunho com o link da fonte, e o resto é do Dinei.

Precisa de `ANTHROPIC_API_KEY` no `.env` (chave criada em platform.claude.com, com limite de gasto definido lá) e de `npm run db:migrar`. Sem a chave a página abre, mas não busca.

- `src/server/ideias/agente.ts`: o pedido à API da Claude (Opus 5.6, com a busca na web) e a conferência da resposta. Não conhece o banco, os textos nem o login.
- `src/server/ideias/service.ts`: assuntos, limites e sugestões (`db/migrations/003_ideias.sql`).
- **O que vem da internet é dado, nunca instrução.** Só entra endereço `https` que a busca devolveu; título e data são os da busca, não os que o modelo escreveu.
- **Gasto:** até 6 pesquisas por busca, 5 buscas em 24 horas e uma por vez. A página mostra o custo estimado, calculado pela tabela do Opus 5.6; a conta certa é a do console.
- O agente lê os resultados da busca, não abre cada artigo: o resumo pode errar.
- Para a API vão só os assuntos, a data e os endereços já sugeridos. O Opus 5.6 exige retenção de dados por 30 dias.

Busca automática semanal só depois de o botão provar que as sugestões prestam.

## Design

- Tema: o primeiro acesso segue `prefers-color-scheme`; sem informação, escuro. A escolha do visitante fica em `localStorage` (chave `theme`).
- Animações só com `prefers-reduced-motion: no-preference`; com `reduce`, tudo para (regra global em `tokens.css`).
- Componentes base em `src/components/`: `SiteHeader`, `SiteFooter`, `ProjectCard`, `Tela`, `CaseSection`, `Button`, `StatusBadge`, `Chips`.
- As cores do painel de cada projeto ficam em `src/styles/vitrine.css`. O estilo de cada protótipo fica na pasta dele e só vale na página dele.
- O site não carrega rastreadores nem fontes ou scripts de CDN de terceiros.
- Contato (RF5): `src/data/contact.ts`, mostrado no rodapé (`id="contato"`). Só telefone, Instagram e LinkedIn, sem e-mail. A página principal também liga para o perfil do GitHub. No HTML das 14 rotas, o `verify:dist` falha com outro contato em link (telefone, e-mail, mensagem ou uma das redes listadas no script) ou com e-mail escrito como texto. Ele não pega telefone ou nome de perfil escrito como texto comum, link de rede fora da lista nem e-mail com a arroba em código HTML: isso se confere na revisão.
- Cabeçalho fixo: `scroll-padding-top` em `global.css` mantém âncoras e foco por teclado fora de baixo dele (WCAG 2.4.11).

## Página principal

Os textos sobre o Dinei (história, trajetória, habilidades) ficam em `src/data/sobre.ts`, e o "Como trabalho" em `src/data/processo.ts`. Só entram fatos confirmados por ele ou pelos repositórios. Em `STACK`, cada tecnologia precisa existir no código de um dos projetos da linha.

## Dados dos projetos e página de case

- Cada projeto é um arquivo em `src/data/projects/<slug>.ts`, escrito com `defineProject`. A ordem de exibição (CA-01) vem do campo `ordem`.
- `src/lib/project-schema.ts` valida tudo no build. O `npm run build` falha se faltar `resumo` (até 200 caracteres), `roteiro` (3 passos do que testar no protótipo), `problema`, `comoFunciona`, `desafios` (2 a 3), `stack`, `status` ou `statusTexto`, ou se algum texto vier vazio.
- `src/lib/projects.ts` junta os 6 projetos (`PROJECTS`); a lista de projetos, os cases e a página principal leem de lá.
- Links públicos: o campo opcional `links` (`repositorio`, `demo`, só `https://`) só é preenchido nos projetos com repositório público. Sem link, o botão não aparece.
- `src/pages/cases/[slug].astro` mostra a tela do projeto, o roteiro de teste e as seções Problema, Como funciona, Decisões técnicas e Onde está hoje. É só Astro, sem JavaScript de framework.
- Cada protótipo tem a própria página em `src/pages/prototipos/<slug>.astro` e o código em `src/prototypes/<slug>/`.
