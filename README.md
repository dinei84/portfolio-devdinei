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

| Comando               | O que faz                                                                                                                                       |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm install`         | Instala as dependências                                                                                                                         |
| `npm run dev`         | Servidor local em `localhost:4321`                                                                                                              |
| `npm run build`       | Gera o site estático em `dist/`                                                                                                                 |
| `npm run preview`     | Serve o `dist/` localmente                                                                                                                      |
| `npm test`            | Roda os testes (Vitest)                                                                                                                         |
| `npm run lint`        | ESLint e checagem de formatação (Prettier)                                                                                                      |
| `npm run format`      | Formata o código com Prettier                                                                                                                   |
| `npm run check`       | `astro check` (tipos e templates)                                                                                                               |
| `npm run verify:dist` | Confere as 11 rotas, `lang="pt-BR"`, cases sem JS de framework, avisos, contatos aprovados e ausência de recursos externos no `dist/`           |
| `npm run size`        | Mede o JS de cada vislumbre em gzip e falha se o exclusivo passar de 50 KB ou se a referência passar do teto                                    |
| `npm run verify:ui`   | Abre o `dist/` no Chrome: rolagem em 360/768/1024/1440 px, foco, menu pelo teclado, contraste, movimento reduzido, InfoTip, aviso e os contatos |

Para rodar só uma parte do `verify:ui`, use `npm run verify:ui -- --only=home` (ou uma lista, como `--only=home,case`). Uma parte não cobre a página inteira: antes do PR, rode sem `--only`, como a CI faz. `npm run verify:ui -- --help` lista as partes.

## Peso do JS por vislumbre

`npm run size` faz um build de medição numa pasta temporária: o mesmo site, mais uma página de referência que não vai para o ar (`scripts/size/referencia.astro`, com o contador de exemplo). Para cada `/prototipos/<slug>`, soma os scripts, as ilhas e os imports, inclusive os carregados sob demanda.

- **Total:** todo o JS da página em gzip.
- **Exclusivo:** só o que a página de referência não carrega. O runtime do React, o `PrototypeShell` e o `InfoTip` ficam fora. O limite é 50 KB (1 KB = 1.024 bytes).
- **Referência:** o JS que é descontado de todos (contador, `PrototypeShell`, `InfoTip` e scripts do layout), sem o runtime do React. Tem teto de 7,5 KB, para uma biblioteca posta ali não sumir da conta. A divisão dos arquivos do build também muda esse valor, mesmo sem código novo. O teto é `REFERENCE_LIMIT_BYTES`, em `scripts/size/measure.mjs`; aumentar exige mudar também o teste e explicar no PR.
- **Pendente:** a página ainda mostra o contador de exemplo. Não falha.

O contador (`src/prototypes/counter/`) precisa continuar no repositório mesmo depois que nenhuma página o usar, porque é ele que define o que é compartilhado.

## CI

Todo PR roda lint, `astro check`, testes, build, `verify:dist`, `size` e `verify:ui` no GitHub Actions.

## Design

- Tema: o primeiro acesso segue `prefers-color-scheme`; sem informação, escuro. A escolha do visitante fica em `localStorage` (chave `theme`).
- Animações só com `prefers-reduced-motion: no-preference`; com `reduce`, tudo para (regra global em `tokens.css`).
- Componentes base em `src/components/`: `SiteHeader`, `SiteFooter`, `Button`, `StatusBadge`, `Chips`.
  O site não carrega rastreadores nem fontes ou scripts de CDN de terceiros.
- Contato (RF5): `src/data/contact.ts`, mostrado no rodapé (`id="contato"`). Só telefone e Instagram, sem e-mail. No HTML das 11 rotas, o `verify:dist` falha com outro contato em link (telefone, e-mail, mensagem ou uma das redes listadas no script) ou com e-mail escrito como texto. Ele não pega telefone ou nome de perfil escrito como texto comum, link de rede fora da lista nem e-mail com a arroba em código HTML: isso se confere na revisão.
- Cabeçalho fixo: `scroll-padding-top` em `global.css` mantém âncoras e foco por teclado fora de baixo dele (WCAG 2.4.11).

## Dados dos projetos e página de case

- Cada projeto é um arquivo em `src/data/projects/<slug>.ts`, escrito com `defineProject`. A ordem de exibição (CA-01) vem do campo `ordem`.
- `src/lib/project-schema.ts` valida tudo no build. O `npm run build` falha se faltar `problema`, `comoFunciona`, `desafios` (2 a 3), `stack`, `status` ou `statusTexto`, ou se algum texto vier vazio.
- `src/lib/projects.ts` junta os 5 projetos (`PROJECTS`); o cabeçalho, a home e as páginas leem de lá.
- Textos provisórios vêm de `src/data/placeholder.ts`. Cada tarefa de case (T-06 a T-10) troca os do seu projeto pelo texto aprovado do relatório.
- Links públicos: o campo opcional `links` (`repositorio`, `demo`, só `https://`) fica vazio até a T-17. Sem link, o botão não aparece.
- `src/pages/cases/[slug].astro` monta as seções Problema, Como funciona, Decisão técnica, Stack, Status e Protótipo. É só Astro, sem JavaScript de framework.
