import { useEffect, useId, useReducer, useRef } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { formatBRL } from '../../lib/money';
import { PrototypeShell } from '../PrototypeShell';
import { campoContagem, campoQuantidade, livrariaReducer, totalDoAcerto } from './domain';
import { INITIAL_LIVRARIA } from './fixtures';

const CONTROL_CLASS =
  'min-h-(--tap) cursor-pointer rounded-control border px-4 py-2 text-[0.9375rem]/[1.2] font-semibold transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px';
/** Indisponível, mas focável: o foco do teclado não se perde quando o botão deixa de valer. */
const UNAVAILABLE_CLASS =
  'aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-border-strong aria-disabled:bg-transparent aria-disabled:text-muted aria-disabled:translate-y-0';
const SECONDARY_CLASS = `${CONTROL_CLASS} ${UNAVAILABLE_CLASS} border-border-strong bg-transparent text-text hover:border-text hover:bg-surface-2`;
/** Botão principal, igual ao Button.astro. */
const PRIMARY_CLASS = `${CONTROL_CLASS} ${UNAVAILABLE_CLASS} w-full border-transparent bg-accent text-on-accent hover:bg-accent-hover`;
const FIELD_CLASS =
  'min-h-(--tap) w-16 flex-none rounded-control border border-border-strong bg-bg px-2 text-center font-mono text-base text-text aria-invalid:border-danger';
const ROW_CLASS = 'rounded-control border border-border p-3';
const NOME_CLASS = 'm-0 text-[0.9375rem]/[1.4] font-semibold';
const DADO_CLASS = 'm-0 font-mono text-[0.8125rem]/[1.5] text-muted';

/** Vislumbre da Livraria Missional (T-12, CA-05): consignação, conferência às cegas e acerto. */
export function LivrariaPrototype({ aviso, contatoHref }: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(livrariaReducer, INITIAL_LIVRARIA);
  const { etapa, deposito, estande, quantidades, contagem, acerto, erro, mensagem, avisos } = state;
  const id = useId();
  const pausado = etapa !== 'venda';
  const contando = etapa === 'conferencia';

  // O botão que muda a etapa sai da tela: o foco vai para o passo seguinte. No erro, vai ao campo.
  const anterior = useRef({ etapa, erro });
  useEffect(() => {
    const mudou = anterior.current.etapa !== etapa;
    const erroNovo = anterior.current.erro !== erro;
    anterior.current = { etapa, erro };
    if (avisos === 0) return; // tela inicial ou Reiniciar: o foco fica onde está
    let alvo = erroNovo ? erro?.campo : undefined;
    if (!alvo && mudou) alvo = contando ? campoContagem(estande[0].id) : 'acerto';
    if (alvo) document.getElementById(`${id}-${alvo}`)?.focus();
    // Só um aviso novo move o foco; digitar não.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [avisos]);

  const pausa = pausado && (
    <p data-testid="pausa" className="mt-0 mb-3 text-small text-muted">
      Em pausa até fechar o acerto.
    </p>
  );

  /** Atributos do campo e a mensagem de erro ligada a ele. */
  const campo = (nome: string) => {
    const invalido = erro?.campo === nome;
    return {
      props: {
        id: `${id}-${nome}`,
        inputMode: 'numeric' as const,
        autoComplete: 'off',
        maxLength: 3,
        'aria-invalid': invalido,
        'aria-describedby': invalido ? `${id}-erro` : undefined,
        className: FIELD_CLASS,
      },
      erro: invalido && (
        <p id={`${id}-erro`} data-testid="erro" className="mt-2 mb-0 text-small text-danger">
          {erro.texto}
        </p>
      ),
    };
  };

  return (
    <PrototypeShell
      onReset={() => dispatch({ type: 'reset' })}
      aviso={aviso}
      contatoHref={contatoHref}
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-6 lg:gap-10">
        <section aria-labelledby={`${id}-deposito`} className="min-w-0">
          <h2 id={`${id}-deposito`} className="mb-3 text-h3">
            Depósito
          </h2>
          {pausa}
          <ul className="m-0 grid list-none gap-2 p-0">
            {deposito.map((titulo) => {
              const { props, erro: textoErro } = campo(campoQuantidade(titulo.id));
              return (
                <li key={titulo.id} data-titulo={titulo.id} className={ROW_CLASS}>
                  <form
                    noValidate
                    onSubmit={(event) => {
                      event.preventDefault();
                      dispatch({ type: 'transferir', titulo: titulo.id });
                    }}
                  >
                    <p className={NOME_CLASS}>{titulo.nome}</p>
                    <p className={DADO_CLASS}>
                      {formatBRL(titulo.preco)} · <span data-testid="saldo">{titulo.saldo}</span> no
                      depósito
                    </p>
                    <div className="mt-2 flex gap-2">
                      <input
                        {...props}
                        aria-label={`Quantidade de ${titulo.nome} para transferir`}
                        value={quantidades[titulo.id]}
                        onChange={(event) =>
                          dispatch({
                            type: 'digitarQuantidade',
                            titulo: titulo.id,
                            valor: event.target.value,
                          })
                        }
                      />
                      <button
                        type="submit"
                        aria-label={`Transferir ao estande: ${titulo.nome}`}
                        aria-disabled={pausado}
                        className={`${SECONDARY_CLASS} flex-1`}
                      >
                        Transferir ao estande
                      </button>
                    </div>
                    {textoErro}
                  </form>
                </li>
              );
            })}
          </ul>
        </section>

        <div className="min-w-0">
          <section aria-labelledby={`${id}-estande`}>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-x-4 md:-mt-2 md:mb-0.5">
              <h2 id={`${id}-estande`} className="m-0 text-h3">
                Estande
              </h2>
              <span className="flex items-center gap-1 text-small text-muted">
                Preço congelado
                <InfoTip
                  nome="Preço congelado"
                  texto="Ao ir para o estande, o livro guarda o preço daquele momento. Se o catálogo mudar depois, o acerto com o parceiro continua com o preço da transferência."
                />
              </span>
            </div>
            {pausa}
            {estande.length === 0 ? (
              <p className="m-0 text-small text-muted">
                O estande está vazio. Transfira livros do depósito.
              </p>
            ) : (
              <ul className="m-0 grid list-none gap-2 p-0">
                {estande.map((remessa) => {
                  const hoje = deposito.find((titulo) => titulo.id === remessa.tituloId)?.preco;
                  return (
                    <li
                      key={remessa.id}
                      data-remessa={remessa.id}
                      className={`${ROW_CLASS} flex items-center justify-between gap-3`}
                    >
                      <div className="min-w-0">
                        <p className={NOME_CLASS}>{remessa.nome}</p>
                        <p className={DADO_CLASS}>
                          <span className="text-text">{formatBRL(remessa.preco)} congelado</span>
                          {hoje !== undefined && hoje !== remessa.preco && (
                            <span className="block">Catálogo: {formatBRL(hoje)}</span>
                          )}
                          <span data-testid="situacao" className="block">
                            {contando
                              ? 'Saldo escondido'
                              : `${remessa.saldo} no estande · ${remessa.vendidos}\u00a0${remessa.vendidos === 1 ? 'vendido' : 'vendidos'}`}
                          </span>
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Vender 1: ${remessa.nome}, ${formatBRL(remessa.preco)}`}
                        // Na contagem, todos ficam iguais: um botão diferente entregaria o saldo.
                        aria-disabled={pausado || remessa.saldo === 0}
                        onClick={() => dispatch({ type: 'vender', remessa: remessa.id })}
                        className={`${SECONDARY_CLASS} flex-none`}
                      >
                        Vender 1
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby={`${id}-conferencia`} className="mt-6">
            <div className="mb-1 flex items-center gap-1">
              <h2 id={`${id}-conferencia`} className="m-0 text-h3">
                Conferência às cegas
              </h2>
              <InfoTip
                nome="Conferência às cegas"
                texto="Quem conta a devolução não vê quantos livros o sistema espera. Assim, o número informado vem da contagem, e não de uma resposta sugerida pela tela."
              />
            </div>
            {contando ? (
              <form
                noValidate
                onSubmit={(event) => {
                  event.preventDefault();
                  dispatch({ type: 'confirmarContagem' });
                }}
              >
                <p className="mt-0 mb-3 text-small text-muted">
                  Quantos livros voltaram do estande? Campo vazio conta como zero.
                </p>
                <ul className="mt-0 mb-3 grid list-none gap-2 p-0">
                  {estande.map((remessa) => {
                    const { props, erro: textoErro } = campo(campoContagem(remessa.id));
                    return (
                      <li key={remessa.id}>
                        <div className="flex items-center justify-between gap-3">
                          <label htmlFor={props.id} className="min-w-0 text-[0.9375rem]/[1.4]">
                            {remessa.nome}
                            <span className={`${DADO_CLASS} block`}>
                              {formatBRL(remessa.preco)}, devolvidos
                            </span>
                          </label>
                          <input
                            {...props}
                            value={contagem[remessa.id] ?? ''}
                            onChange={(event) =>
                              dispatch({
                                type: 'digitarContagem',
                                remessa: remessa.id,
                                valor: event.target.value,
                              })
                            }
                          />
                        </div>
                        {textoErro}
                      </li>
                    );
                  })}
                </ul>
                <button type="submit" className={PRIMARY_CLASS}>
                  Confirmar contagem
                </button>
              </form>
            ) : (
              etapa === 'venda' && (
                <button
                  type="button"
                  aria-disabled={estande.length === 0}
                  onClick={() => dispatch({ type: 'iniciarConferencia' })}
                  className={PRIMARY_CLASS}
                >
                  Conferir devolução
                </button>
              )
            )}
            {etapa === 'acerto' && (
              <p className="m-0 text-small text-muted">
                Contagem confirmada. Falta fechar o acerto.
              </p>
            )}
          </section>

          {acerto && (
            <section aria-labelledby={`${id}-acerto`} data-testid="acerto" className="mt-6">
              <h2 id={`${id}-acerto`} tabIndex={-1} className="mb-3 text-h3">
                {acerto.fechado ? 'Acerto fechado' : 'Acerto'}
              </h2>
              <ul className="m-0 grid list-none gap-3 p-0">
                {acerto.linhas.map((linha) => (
                  <li key={linha.id}>
                    <p className={NOME_CLASS}>{linha.nome}</p>
                    <dl className="m-0 text-small">
                      {[
                        [
                          `${linha.vendidos} ${linha.vendidos === 1 ? 'vendido' : 'vendidos'} × ${formatBRL(linha.preco)}`,
                          formatBRL(linha.vendidos * linha.preco),
                        ],
                        [
                          `${linha.devolvidos} ${linha.devolvidos === 1 ? 'devolvido' : 'devolvidos'}`,
                          'de volta ao depósito',
                        ],
                        [`${linha.restantes} em estoque no estande`, 'sem cobrança'],
                      ].map(([termo, valor]) => (
                        <div key={termo} className="flex justify-between gap-4">
                          <dt className="min-w-0">{termo}</dt>
                          <dd className="m-0 text-right text-muted">{valor}</dd>
                        </div>
                      ))}
                    </dl>
                  </li>
                ))}
              </ul>
              <p className="mt-3 mb-3 flex items-baseline justify-between gap-4 border-t border-border pt-3 font-semibold">
                {acerto.fechado ? 'Total cobrado' : 'Total a cobrar'}
                <span data-testid="total" className="font-mono text-h3">
                  {formatBRL(totalDoAcerto(acerto.linhas))}
                </span>
              </p>
              {!acerto.fechado && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'fecharAcerto' })}
                  className={PRIMARY_CLASS}
                >
                  Fechar acerto
                </button>
              )}
            </section>
          )}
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
