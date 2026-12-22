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

**Exceção:** a branch auxiliar do back-merge (`chore/back-merge-...`) sai da `main`, não da `release`, e o PR dela vai para a `release`. Veja [Back-merge](#back-merge-main--release).

## Hotfix

- Toda correção urgente em produção vai como `hotfix/`, mesmo quando seria um `chore/`. Exemplos: dependência com falha de segurança, ou CI quebrada na `main`.
- O `hotfix/` sai da `main` e tem PR para a `main`.
- Depois do merge na `main`, faça o [back-merge](#back-merge-main--release).

## Back-merge `main` → `release`

Faça o back-merge **depois de todo hotfix e depois de todo lançamento** `release` → `main`. Ele leva para a `release` os commits que só existem na `main` (o merge commit do lançamento e os hotfixes). Sem ele, a `release` fica desatualizada em relação à `main` e o próximo PR de lançamento trava, porque a proteção exige a branch do PR atualizada com o destino.

O back-merge **sempre** usa uma branch auxiliar criada a partir da `main`. Nunca abra o PR com a própria `main` como origem: a `release` quase sempre está à frente da `main`, e a `main` é protegida, então não dá para atualizá-la.

1. Crie a branch auxiliar a partir da `main` e traga a `release` para dentro dela:

   ```bash
   git fetch origin
   git switch -c chore/back-merge-v1-0 origin/main
   git merge --no-edit origin/release
   ```

   Se houver conflito, resolva nessa branch (nunca na `main`) e conclua o merge.

2. Rode as verificações de [Antes de abrir o PR](#antes-de-abrir-o-pr).
3. Envie a branch e abra o PR dela para a `release`, com o título `chore(back-merge): <hotfix ou release vX.Y>`.
4. Merge com **"Create a merge commit"**, depois do OK do Dinei.

O nome da branch é `chore/back-merge-<motivo>` (ex.: `chore/back-merge-v1-0`, `chore/back-merge-hotfix-xyz`). Esse é o único `chore/` que sai da `main`.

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

Dois PRs fogem desse formato:

| PR                            | Título                                        | Exemplo                                                            |
| ----------------------------- | --------------------------------------------- | ------------------------------------------------------------------ |
| Lançamento `release` → `main` | `release: vX.Y`                               | `release: v1.0`                                                    |
| Back-merge `main` → `release` | `chore(back-merge): <hotfix ou release vX.Y>` | `chore(back-merge): hotfix/xyz`, `chore(back-merge): release v1.0` |

A descrição do PR segue o modelo em [`.github/pull_request_template.md`](.github/pull_request_template.md).

## Lançamento `release` → `main`

1. **Quando:** as tarefas do lançamento estão mergeadas na `release`, homologadas, e o Dinei pediu o lançamento.
2. **Quem abre:** o agente que recebeu o pedido de lançamento. Ele abre o PR da `release` para a `main`, com o título `release: vX.Y`.
3. **Descrição:** a lista dos PRs que entram (links) e o resultado do check.
4. **Merge:** só depois do OK do Dinei, com **"Create a merge commit"**.
5. **Depois do merge:** faça o [back-merge](#back-merge-main--release) `main` → `release`, para o próximo lançamento não ficar desatualizado.

## Regras de merge

- Merge só por PR; ninguém envia commits direto para `main` ou `release`. A regra vale também para administradores (`enforce_admins` ligado nas duas branches).
- O check **"Lint, check, testes e build"** precisa estar verde.
- Merge em `release` e em `main` só com aprovação do Dinei. Aprovação é o **OK do Dinei no chat do time**, não uma review "Approve" do GitHub. Os PRs saem da conta dona do repositório, e o GitHub não deixa o autor aprovar o próprio PR.
- No lançamento `release` → `main` e no back-merge `main` → `release`, use sempre **"Create a merge commit"**. Squash e rebase criam commits que só existem numa das branches; as duas passam a divergir e a dar conflito a cada lançamento.
- Sem force push.

## Antes de abrir o PR

Rode o mesmo que a CI roda:

```bash
npm run lint
npm run check
npm test
npm run build
npm run verify:dist
npm run size
npm run verify:ui
```

`verify:dist` e `verify:ui` conferem o `dist/`, por isso rode-os depois do `build`. O `size` faz o próprio build de medição. O `verify:ui` precisa do Chrome ou do Chromium instalado (ou de `CHROME_PATH`).
