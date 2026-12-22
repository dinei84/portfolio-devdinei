import { useId, useReducer } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { formatBRL } from '../../lib/money';
import { PrototypeShell } from '../PrototypeShell';
import { dipdvReducer, formatarPosicao, totalDosItens, type Direcao } from './domain';
import { CARDAPIO, INITIAL_DIPDV } from './fixtures';

const CONTROL_CLASS =
  'cursor-pointer rounded-control border transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px';
const SECONDARY_CLASS = `${CONTROL_CLASS} border-border-strong bg-transparent text-text hover:border-text hover:bg-surface-2`;
/** Indisponível, mas focável: o foco do teclado não se perde quando o pedido chega à ponta. */
const UNAVAILABLE_CLASS =
  'aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-border-strong aria-disabled:bg-transparent aria-disabled:text-muted aria-disabled:translate-y-0';
/** Botão principal, igual ao Button.astro. */
const SEND_CLASS = `${CONTROL_CLASS} ${UNAVAILABLE_CLASS} min-h-(--tap) w-full border-transparent bg-accent px-5 py-2 text-[0.9375rem]/[1.2] font-semibold text-on-accent hover:bg-accent-hover`;

const SETAS: readonly { direcao: Direcao; rotulo: string; traco: string }[] = [
  { direcao: 'subir', rotulo: 'Subir', traco: 'm6 14 6-6 6 6' },
  { direcao: 'descer', rotulo: 'Descer', traco: 'm6 10 6 6 6-6' },
];

/** Vislumbre do DiPDV (T-11, CA-04): comanda, total e fila com posição fracionária. */
export function DipdvPrototype({ aviso, contatoHref }: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(dipdvReducer, INITIAL_DIPDV);
  const { comanda, fila, proximoNumero, ultimoMovido, mensagem, avisos } = state;
  const id = useId();
  const vazia = comanda.length === 0;

  return (
    <PrototypeShell
      onReset={() => dispatch({ type: 'reset' })}
      aviso={aviso}
      contatoHref={contatoHref}
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-6 lg:gap-10">
        <div className="min-w-0">
          <section aria-labelledby={`${id}-cardapio`}>
            <h2 id={`${id}-cardapio`} className="mb-3 text-h3">
              Cardápio
            </h2>
            <ul className="m-0 grid list-none grid-cols-2 gap-2 p-0">
              {CARDAPIO.map((item) => (
                <li key={item.id} className="flex">
                  <button
                    type="button"
                    aria-label={`Adicionar ${item.nome}, ${formatBRL(item.preco)}`}
                    onClick={() => dispatch({ type: 'adicionar', id: item.id })}
                    className={`${SECONDARY_CLASS} flex min-h-(--tap) w-full min-w-0 flex-col justify-between gap-1 px-3 py-2 text-left`}
                  >
                    <span className="text-[0.9375rem]/[1.3] font-semibold">{item.nome}</span>
                    <span className="font-mono text-[0.8125rem]/[1.4] text-muted">
                      {formatBRL(item.preco)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby={`${id}-comanda`} className="mt-8">
            <h2 id={`${id}-comanda`} className="mb-3 text-h3">
              Comanda
            </h2>
            {vazia ? (
              <p className="m-0 text-small text-muted">
                {proximoNumero > INITIAL_DIPDV.proximoNumero
                  ? `Pedido ${proximoNumero - 1} enviado à fila.`
                  : 'Escolha um item do cardápio para começar.'}
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0 text-[0.9375rem]/[1.4]">
                {comanda.map((item) => (
                  <li key={item.id} className="flex items-baseline justify-between gap-4">
                    <span className="min-w-0">
                      {item.quantidade} × {item.nome}
                    </span>
                    <span className="flex-none font-mono text-[0.875rem]">
                      {formatBRL(item.preco * item.quantidade)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3 mb-3 flex items-center justify-between gap-4 border-t border-border pt-2">
              <span className="flex items-center gap-1 font-semibold">
                Total
                <InfoTip
                  nome="Total"
                  texto="Aqui o total soma centavos inteiros, sem as frações que causam erro de arredondamento. No DiPDV, os valores usam um tipo decimal exato, com arredondamento controlado."
                />
              </span>
              <span data-testid="total" className="font-mono text-h3">
                {formatBRL(totalDosItens(comanda))}
              </span>
            </div>
            <button
              type="button"
              aria-disabled={vazia}
              onClick={() => dispatch({ type: 'enviar' })}
              className={SEND_CLASS}
            >
              Enviar à fila
            </button>
          </section>
        </div>

        <section aria-labelledby={`${id}-fila`} className="min-w-0">
          <div className="mb-3 flex items-center gap-1 md:-mt-2">
            <h2 id={`${id}-fila`} className="m-0 text-h3">
              Fila
            </h2>
            <InfoTip
              nome="Fila"
              texto="Cada pedido guarda uma posição. O pedido movido recebe um valor no meio dos vizinhos, como 1,5 entre 1 e 2. Assim, os outros pedidos da fila não precisam mudar."
            />
          </div>
          <ol className="m-0 grid list-none gap-2 p-0">
            {fila.map((pedido, i) => {
              const movido = ultimoMovido?.numero === pedido.numero ? ultimoMovido : null;
              return (
                <li
                  key={pedido.numero}
                  data-pedido={pedido.numero}
                  className={`flex items-center justify-between gap-3 rounded-control border p-3 ${movido ? 'border-accent' : 'border-border'}`}
                >
                  <div className="min-w-0">
                    <p className="m-0 text-[0.9375rem]/[1.4] font-semibold">
                      Pedido {pedido.numero}
                    </p>
                    <p className="m-0 text-small text-muted">
                      {pedido.itens
                        .map((item) => `${item.quantidade}\u00a0× ${item.nome}`)
                        .join(', ')}
                    </p>
                    <p className="mt-1 mb-0 font-mono text-[0.8125rem]/[1.4]">
                      <span data-testid="posicao">Posição {formatarPosicao(pedido.posicao)}</span>
                      {movido && ` (era ${formatarPosicao(movido.posicaoAnterior)})`}
                      <span className="block text-muted">
                        {formatBRL(totalDosItens(pedido.itens))}
                      </span>
                    </p>
                  </div>
                  <div className="flex flex-none gap-2">
                    {SETAS.map(({ direcao, rotulo, traco }) => (
                      <button
                        key={direcao}
                        type="button"
                        aria-label={`${rotulo} pedido ${pedido.numero}`}
                        aria-disabled={direcao === 'subir' ? i === 0 : i === fila.length - 1}
                        onClick={() => dispatch({ type: 'mover', numero: pedido.numero, direcao })}
                        className={`${SECONDARY_CLASS} ${UNAVAILABLE_CLASS} grid size-(--tap) place-items-center`}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="size-5"
                        >
                          <path d={traco} />
                        </svg>
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      </div>
      {/* O leitor de tela só lê quando o texto da região muda. Duas regiões se revezam: um aviso
          repetido (como subir o primeiro da fila de novo) sai de uma e entra na outra. */}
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
