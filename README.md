# Portfólio DevDinei

Site estático do portfólio do Dinei: home, páginas de case e protótipos interativos.

## Stack

- [Astro](https://astro.build) (site estático) com React só nos protótipos
- TypeScript em modo `strict`
- Tailwind CSS 4 com os tokens do design (`src/styles/tokens.css`)
- Fontes Inter e JetBrains Mono servidas pelo próprio site (`@fontsource-variable`, sem CDN)
- Vitest + Testing Library
- ESLint + Prettier

## Rotas

| Rota                 | Conteúdo                |
| -------------------- | ----------------------- |
| `/`                  | Home                    |
| `/cases/<slug>`      | Página de case (sem JS) |
| `/prototipos/<slug>` | Protótipo em tela cheia |

Slugs: `dipdv`, `livraria-missional`, `audiobook`, `game-time`, `erp-fretes`.

## Comandos

Requer Node.js 22.23.4 ou mais novo (versão do CI em `.nvmrc`).

| Comando               | O que faz                                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------------------- |
| `npm install`         | Instala as dependências                                                                                       |
| `npm run dev`         | Servidor local em `localhost:4321`                                                                            |
| `npm run build`       | Gera o site estático em `dist/`                                                                               |
| `npm run preview`     | Serve o `dist/` localmente                                                                                    |
| `npm test`            | Roda os testes (Vitest)                                                                                       |
| `npm run lint`        | ESLint e checagem de formatação (Prettier)                                                                    |
| `npm run format`      | Formata o código com Prettier                                                                                 |
| `npm run check`       | `astro check` (tipos e templates)                                                                             |
| `npm run verify:dist` | Confere as 11 rotas, `lang="pt-BR"` e ausência de recursos externos no `dist/`                                |
| `npm run verify:ui`   | Abre o `dist/` no Chrome: rolagem em 360/768/1440 px, foco, menu pelo teclado, contraste e movimento reduzido |

## CI

Todo PR roda lint, `astro check`, testes, build, `verify:dist` e `verify:ui` no GitHub Actions.

## Design

- Tema: o primeiro acesso segue `prefers-color-scheme`; sem informação, escuro. A escolha do visitante fica em `localStorage` (chave `theme`).
- Animações só com `prefers-reduced-motion: no-preference`; com `reduce`, tudo para (regra global em `tokens.css`).
- Componentes base em `src/components/`: `SiteHeader`, `SiteFooter`, `Button`, `StatusBadge`, `Chips`.
  O site não carrega rastreadores nem fontes ou scripts de CDN de terceiros.
