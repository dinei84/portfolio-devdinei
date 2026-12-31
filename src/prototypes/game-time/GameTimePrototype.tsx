import { useEffect, useId, useReducer } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { formatarHoras, gameTimeReducer, ganho, type Campo, type Visao } from './domain';
import { INITIAL_GAME_TIME } from './fixtures';

const CONTROL_CLASS =
  'min-h-(--tap) cursor-pointer rounded-control border px-4 py-2 text-[0.9375rem]/[1.2] font-semibold transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px';
const SECONDARY_CLASS = `${CONTROL_CLASS} border-border-strong bg-transparent text-text hover:border-text hover:bg-surface-2`;
/** Já concluída, mas focável: o foco do teclado não se perde depois de concluir. */
const DONE_CLASS =
  'aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-border-strong aria-disabled:bg-transparent aria-disabled:text-muted aria-disabled:translate-y-0';
/** Botão principal, igual ao Button.astro. */
const PRIMARY_CLASS = `${CONTROL_CLASS} w-full border-transparent bg-accent text-on-accent hover:bg-accent-hover`;
const FIELD_CLASS =
  'mt-1 block min-h-(--tap) w-full min-w-0 rounded-control border border-border-strong bg-bg px-3 text-base font-normal text-text placeholder:text-muted placeholder:opacity-100 aria-invalid:border-danger';

const VISOES: readonly { visao: Visao; rotulo: string; papel: string }[] = [
  { visao: 'pai', rotulo: 'Pai', papel: 'Cria tarefas e pode concluir.' },
  { visao: 'filho', rotulo: 'Filho', papel: 'Conclui tarefas e vê o saldo.' },
];

/** Vislumbre do Game Time (T-14, CA-07): tarefas que viram minutos, na visão do pai e na do filho. */
export function GameTimePrototype({ aviso, contatoHref }: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(gameTimeReducer, INITIAL_GAME_TIME);
  const { visao, saldo, tarefas, rascunho, erro, mensagem, avisos } = state;
  const id = useId();

  // Cada recusa cria um erro novo, até com o mesmo texto: o foco vai ao campo todas as vezes.
  useEffect(() => {
    if (erro) document.getElementById(`${id}-${erro.campo}`)?.focus();
  }, [erro, id]);

  const campo = (nome: Campo, rotulo: string, maxLength: number) => (
    <label className="block min-w-0 text-[0.9375rem]/[1.4] font-semibold">
      {rotulo}
      <input
        id={`${id}-${nome}`}
        value={rascunho[nome]}
        onChange={(event) => dispatch({ type: 'digitar', campo: nome, valor: event.target.value })}
        inputMode={nome === 'nome' ? undefined : 'numeric'}
        placeholder={nome === 'nome' ? 'Ex.: regar as plantas' : undefined}
        autoComplete="off"
        maxLength={maxLength}
        aria-invalid={erro?.campo === nome}
        aria-describedby={erro?.campo === nome ? `${id}-erro` : undefined}
        className={FIELD_CLASS}
      />
    </label>
  );

  return (
    <PrototypeShell
      onReset={() => dispatch({ type: 'reset' })}
      aviso={aviso}
      contatoHref={contatoHref}
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-6 lg:gap-10">
        <div className="min-w-0">
          <section aria-labelledby={`${id}-visao`}>
            <h2 id={`${id}-visao`} data-testid="titulo-visao" className="mb-3 text-h3">
              Ver como
            </h2>
            <div className="flex items-center gap-2">
              {VISOES.map((opcao) => (
                <button
                  key={opcao.visao}
                  type="button"
                  aria-pressed={visao === opcao.visao}
                  onClick={() => dispatch({ type: 'verComo', visao: opcao.visao })}
                  className={`${SECONDARY_CLASS} inline-flex flex-1 items-center justify-center gap-2 aria-pressed:border-accent aria-pressed:bg-surface-2 aria-pressed:text-accent`}
                >
                  {/* A visão aberta não se distingue só pela cor. */}
                  {visao === opcao.visao && (
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.25"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      className="size-4 flex-none"
                    >
                      <path d="m5 12.5 4.5 4.5L19 7.5" />
                    </svg>
                  )}
                  {opcao.rotulo}
                </button>
              ))}
              <InfoTip
                nome="Visão do filho"
                texto="Na visão do filho, o formulário de criar tarefa sai da tela. Só o pai decide quanto cada tarefa vale; o filho conclui as tarefas e acompanha o saldo."
              />
            </div>
            <p data-testid="papel" className="mt-2 mb-0 text-small text-muted">
              {VISOES.find((opcao) => opcao.visao === visao)?.papel}
            </p>
          </section>

          {/* Só o pai cria: na visão do filho, o formulário nem é renderizado. */}
          {visao === 'pai' && (
            <section aria-labelledby={`${id}-criar`} className="mt-6">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4">
                <h2 id={`${id}-criar`} className="m-0 text-h3">
                  Nova tarefa
                </h2>
                <span className="flex items-center gap-1 text-small text-muted">
                  Valor e peso
                  <InfoTip
                    nome="Valor e peso"
                    texto="O ganho é o valor em minutos vezes o peso. Uma tarefa de 30 minutos com peso 2 soma 60 minutos ao saldo, ou seja, 1 hora."
                  />
                </span>
              </div>
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  dispatch({ type: 'criar' });
                }}
              >
                {campo('nome', 'Tarefa', 40)}
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {campo('valor', 'Valor (minutos)', 3)}
                  {campo('peso', 'Peso', 3)}
                </div>
                {/* Lugar reservado: o erro aparece sem empurrar o botão. */}
                <p
                  id={`${id}-erro`}
                  data-testid="erro"
                  className="my-2 min-h-[1lh] text-small text-danger"
                >
                  {erro?.texto}
                </p>
                <button type="submit" className={PRIMARY_CLASS}>
                  Criar tarefa
                </button>
              </form>
            </section>
          )}
        </div>

        <div className="min-w-0">
          <section aria-labelledby={`${id}-saldo`}>
            <h2 id={`${id}-saldo`} className="mb-1 text-h3">
              Saldo
            </h2>
            <p className="m-0 flex flex-wrap items-baseline gap-x-3 font-mono">
              <span data-testid="saldo" className="text-h2">
                {saldo} min
              </span>
              <span className="text-small text-muted">{formatarHoras(saldo)}</span>
            </p>
          </section>

          <section aria-labelledby={`${id}-tarefas`} className="mt-6">
            <h2 id={`${id}-tarefas`} className="mb-3 text-h3">
              Tarefas
            </h2>
            <ul className="m-0 grid list-none gap-2 p-0">
              {tarefas.map((tarefa) => (
                <li
                  key={tarefa.id}
                  data-tarefa={tarefa.id}
                  className="flex items-center justify-between gap-3 rounded-control border border-border p-3"
                >
                  <div className="min-w-0">
                    {/* Quem digita o nome é a pessoa: palavra sem espaço quebra em vez de estourar. */}
                    <p className="m-0 text-[0.9375rem]/[1.4] font-semibold wrap-anywhere">
                      {tarefa.nome}
                    </p>
                    <p
                      data-testid="conta"
                      className="m-0 font-mono text-[0.8125rem]/[1.5] text-muted"
                    >
                      {tarefa.valor} min × peso {tarefa.peso}
                      <span className={`block ${tarefa.concluida ? 'text-success' : 'text-text'}`}>
                        {tarefa.concluida ? `+${ganho(tarefa)} min` : `Vale ${ganho(tarefa)} min`}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`${tarefa.concluida ? 'Concluída' : 'Concluir'}: ${tarefa.nome}`}
                    aria-disabled={tarefa.concluida}
                    onClick={() => dispatch({ type: 'concluir', id: tarefa.id })}
                    // Largura fixa: "Concluída" é mais larga e quebraria o texto ao lado.
                    className={`${SECONDARY_CLASS} ${DONE_CLASS} w-28 flex-none`}
                  >
                    {tarefa.concluida ? 'Concluída' : 'Concluir'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
      {/* Duas regiões se revezam, como no DiPDV: um aviso repetido sai de uma e entra na outra, e o
          leitor de tela o lê de novo. */}
      <div data-testid="mensagem" className="sr-only">
        {[1, 0].map((vez) => (
          <p key={vez} role="status">
            {avisos % 2 === vez && mensagem}
          </p>
        ))}
      </div>
    </PrototypeShell>
  );
}
