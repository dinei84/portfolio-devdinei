# Como contribuir

Padrão de branches e pull requests (PRs) deste repositório.

## Branches principais

| Branch    | Papel                                                                  |
| --------- | ---------------------------------------------------------------------- |
| `main`    | Produção. Só recebe código vindo de `release` ou de um `hotfix/`.      |
| `release` | Homologação. Recebe as tarefas da SPEC e as correções antes da `main`. |

## Prefixos de branch

| Prefixo     | Quando usar                                               | Base      | PR para   |
| ----------- | --------------------------------------------------------- | --------- | --------- |
| `feature/`  | Nova funcionalidade ou tarefa da SPEC                     | `release` | `release` |
| `bugfix/`   | Correção de defeito achado em homologação                 | `release` | `release` |
| `hotfix/`   | Correção urgente em produção                              | `main`    | `main`    |
| `docs/`     | Só documentação                                           | `release` | `release` |
| `chore/`    | Configuração, dependências ou CI, sem mudar comportamento | `release` | `release` |
| `refactor/` | Mudança interna, sem mudar comportamento                  | `release` | `release` |
| `test/`     | Só testes                                                 | `release` | `release` |

Depois que um `hotfix/` entra na `main`, faça o back-merge da `main` para a `release`, por PR, para a correção não se perder no próximo lançamento.

## Nome da branch

Formato: `tipo/descricao-curta-em-kebab-case` (minúsculas, palavras separadas por hífen, sem acento).

Para tarefa da SPEC, inclua o ID logo depois do prefixo:

```text
feature/t-05-modelo-de-case
bugfix/t-03-card-cortado-em-360
docs/padrao-de-branches-e-prs
```

## Título do PR

Formato: `tipo(T-XX): descrição curta`, no imperativo.

Para trabalho de processo, sem tarefa da SPEC, use `tipo(escopo): descrição`.

```text
feature(T-05): criar modelo de página de case
bugfix(T-03): corrigir card cortado em 360 px
docs(processo): documentar padrão de branches e PRs
```

A descrição do PR segue o modelo em [`.github/pull_request_template.md`](.github/pull_request_template.md).

## Regras de merge

- Merge só por PR; ninguém envia commits direto para `main` ou `release`.
- O check **"Lint, check, testes e build"** precisa estar verde.
- Merge em `release` e em `main` só com aprovação do Dinei.
- Sem force push.

## Antes de abrir o PR

```bash
npm run lint
npm run check
npm test
npm run build
```
