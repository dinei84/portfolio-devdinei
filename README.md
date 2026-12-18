# Portfólio DevDinei

Site estático do portfólio do Dinei: home, páginas de case e protótipos interativos.

## Stack

- [Astro](https://astro.build) (site estático) com React só nos protótipos
- TypeScript em modo `strict`
- Tailwind CSS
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

| Comando               | O que faz                                                                      |
| --------------------- | ------------------------------------------------------------------------------ |
| `npm install`         | Instala as dependências                                                        |
| `npm run dev`         | Servidor local em `localhost:4321`                                             |
| `npm run build`       | Gera o site estático em `dist/`                                                |
| `npm run preview`     | Serve o `dist/` localmente                                                     |
| `npm test`            | Roda os testes (Vitest)                                                        |
| `npm run lint`        | ESLint e checagem de formatação (Prettier)                                     |
| `npm run format`      | Formata o código com Prettier                                                  |
| `npm run check`       | `astro check` (tipos e templates)                                              |
| `npm run verify:dist` | Confere as 11 rotas, `lang="pt-BR"` e ausência de recursos externos no `dist/` |

## CI

Todo PR roda lint, `astro check`, testes, build e `verify:dist` no GitHub Actions.
O site não carrega rastreadores nem fontes ou scripts de CDN de terceiros.
