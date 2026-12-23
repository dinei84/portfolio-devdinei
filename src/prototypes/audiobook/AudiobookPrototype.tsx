import { useEffect, useId, useReducer } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import {
  audiobookReducer,
  concluido,
  emAndamento,
  ETAPAS,
  formatarTempo,
  LEITURA_MS,
  LIMIAR,
  SEGUNDO_MS,
  type Capitulo,
} from './domain';
import { INITIAL_AUDIOBOOK, PDF } from './fixtures';

const CONTROL_CLASS =
  'min-h-(--tap) cursor-pointer rounded-control border px-4 py-2 text-[0.9375rem]/[1.2] font-semibold transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px';
/** Indisponível, mas focável: o foco do teclado não se perde quando o botão deixa de valer. */
const UNAVAILABLE_CLASS =
  'aria-disabled:cursor-not-allowed aria-disabled:border-dashed aria-disabled:border-border-strong aria-disabled:bg-transparent aria-disabled:text-muted aria-disabled:translate-y-0';
const SECONDARY_CLASS = `${CONTROL_CLASS} ${UNAVAILABLE_CLASS} border-border-strong bg-transparent text-text hover:border-text hover:bg-surface-2`;
/** Botão principal, igual ao Button.astro. */
const PRIMARY_CLASS = `${CONTROL_CLASS} ${UNAVAILABLE_CLASS} w-full border-transparent bg-accent text-on-accent hover:bg-accent-hover`;
const ROW_CLASS = 'rounded-control border border-border p-3';
const NOME_CLASS = 'm-0 text-[0.9375rem]/[1.4] font-semibold';
const DADO_CLASS = 'm-0 font-mono text-[0.8125rem]/[1.5] text-muted';

/** O que cada etapa da cadeia mostra num capítulo. As três linhas existem desde o começo. */
function textoDaEtapa(capitulo: Capitulo, indice: number, lendo: boolean): string {
  const leitura = capitulo.leituras[indice];
  if (leitura) {
    const { confianca, decisao } = leitura;
    const destino = decisao === 'próxima etapa' ? `: ${ETAPAS[indice + 1].nome}` : '';
    return `${confianca}% · ${decisao}${destino}`;
  }
  if (concluido(capitulo)) return 'não precisou';
  if (lendo && indice === capitulo.leituras.length) return 'lendo…';
  return indice === 0 ? 'na fila' : 'se precisar';
}

/** Vislumbre do App de audiobook (T-13, CA-06): cadeia de leitura, fila e player sem áudio. */
export function AudiobookPrototype({ aviso, contatoHref }: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(audiobookReducer, INITIAL_AUDIOBOOK);
  const { escolhido, iniciado, capitulos, player, mensagem, avisos } = state;
  const id = useId();
  const atual = emAndamento(state);
  const noPlayer = capitulos.find((capitulo) => capitulo.id === player.capitulo);
  const prontos = capitulos.filter(concluido).length;

  // `atual` muda a cada leitura; Reiniciar e o fim da fila cancelam a próxima.
  useEffect(() => {
    if (!atual) return;
    const espera = setTimeout(() => dispatch({ type: 'lerEtapa' }), LEITURA_MS);
    return () => clearTimeout(espera);
  }, [atual]);

  useEffect(() => {
    if (!player.andando) return;
    const relogio = setInterval(() => dispatch({ type: 'passarSegundo' }), SEGUNDO_MS);
    return () => clearInterval(relogio);
  }, [player.andando]);

  let andamento = 'Escolha o PDF para começar.';
  if (iniciado) andamento = `${prontos} de ${capitulos.length} capítulos concluídos.`;
  else if (escolhido) andamento = 'Tudo pronto para iniciar.';

  let acaoDoPlayer = 'Iniciar player';
  if (player.andando) acaoDoPlayer = 'Pausar player';
  else if (noPlayer && player.tempo === noPlayer.duracao) acaoDoPlayer = 'Recomeçar player';
  else if (player.tempo > 0) acaoDoPlayer = 'Continuar player';

  return (
    <PrototypeShell
      onReset={() => dispatch({ type: 'reset' })}
      captionExtra="simulação, projeto em construção"
      aviso={aviso}
      contatoHref={contatoHref}
    >
      <div className="grid gap-8 md:grid-cols-2 md:gap-6 lg:gap-10">
        <div className="min-w-0">
          <section aria-labelledby={`${id}-pdf`}>
            <h2 id={`${id}-pdf`} className="mb-3 text-h3">
              PDF de exemplo
            </h2>
            <div className={`${ROW_CLASS} mb-3 flex items-center justify-between gap-3`}>
              <div className="min-w-0">
                <p className={NOME_CLASS}>{PDF}</p>
                <p className={DADO_CLASS}>{capitulos.length} capítulos, nada é enviado</p>
              </div>
              <button
                type="button"
                data-testid="escolha"
                aria-label={`${escolhido ? 'Escolhido' : 'Escolher'}: ${PDF}`}
                aria-disabled={escolhido}
                onClick={() => dispatch({ type: 'escolher' })}
                className={`${SECONDARY_CLASS} min-w-27 flex-none`}
              >
                {escolhido ? 'Escolhido' : 'Escolher'}
              </button>
            </div>
            <button
              type="button"
              aria-disabled={!escolhido || iniciado}
              onClick={() => dispatch({ type: 'iniciar' })}
              className={PRIMARY_CLASS}
            >
              Iniciar conversão
            </button>
            <p data-testid="andamento" className="mt-2 mb-0 text-small text-muted">
              {andamento}
            </p>
          </section>

          <section aria-labelledby={`${id}-cadeia`} className="mt-6">
            <h2 id={`${id}-cadeia`} className="mb-3 text-h3">
              Cadeia de leitura
            </h2>
            <ol className="m-0 grid list-decimal gap-1 pl-5 text-[0.9375rem]/[1.5]">
              {ETAPAS.map(({ id: etapa, nome, resumo }) => (
                <li key={etapa}>
                  <span className="font-semibold">{nome}:</span> {resumo}
                </li>
              ))}
            </ol>
            <div className="mt-2 grid text-[0.9375rem]/[1.4]">
              <p className="m-0 flex items-center gap-1">
                <span data-testid="limiar">
                  Limiar de confiança: <span className="font-mono">{LIMIAR}%</span>
                </span>
                <InfoTip
                  nome="Limiar de confiança"
                  texto="O texto lido recebe uma nota de confiança. Se ela alcança o limiar, o capítulo é aceito. O OCR só entra quando a nota da extração fica abaixo, sinal de que o texto saiu ruim."
                />
              </p>
              <p className="m-0 flex items-center gap-1">
                Último recurso pago
                <InfoTip
                  nome="Último recurso pago"
                  texto="A cadeia vai da leitura mais barata para a mais cara. A API paga cobra pelo uso, então só entra quando a extração e o OCR não dão um texto confiável."
                />
              </p>
            </div>
          </section>
        </div>

        <div className="min-w-0">
          <section aria-labelledby={`${id}-player`}>
            <h2 id={`${id}-player`} className="mb-1 text-h3">
              Player simulado
            </h2>
            <p className="mt-0 mb-3 text-small text-muted">
              Sem áudio. O tempo corre {1000 / SEGUNDO_MS} vezes mais rápido.
            </p>
            {/* Antes da fila, que cresce durante a conversão: o botão não sai do lugar. Vazio, o player
                já tem a altura final, para a fila também não descer no primeiro capítulo. */}
            {noPlayer ? (
              <>
                <p className={NOME_CLASS}>
                  {noPlayer.nome}: {noPlayer.titulo}
                </p>
                {/* Linha própria: em 360 px, ao lado do título, ela o quebraria em alguns capítulos. */}
                <p data-testid="tempo" className="m-0 font-mono text-[0.9375rem]/[1.4]">
                  {formatarTempo(player.tempo)} / {formatarTempo(noPlayer.duracao)}
                </p>
                <div
                  role="progressbar"
                  aria-label={`Tempo do ${noPlayer.nome}`}
                  aria-valuemin={0}
                  aria-valuemax={noPlayer.duracao}
                  aria-valuenow={player.tempo}
                  aria-valuetext={`${formatarTempo(player.tempo)} de ${formatarTempo(noPlayer.duracao)}`}
                  className="mt-2 mb-3 h-3 overflow-hidden rounded-pill border border-border-strong bg-bg"
                >
                  <div
                    className="h-full bg-accent"
                    style={{ width: `${(player.tempo / noPlayer.duracao) * 100}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'alternarPlayer' })}
                  className={`${SECONDARY_CLASS} w-full`}
                >
                  {acaoDoPlayer}
                </button>
              </>
            ) : (
              <p className="m-0 grid min-h-[7.375rem] place-items-center rounded-control border border-border p-3 text-small text-muted">
                Nenhum capítulo concluído ainda.
              </p>
            )}
          </section>

          <section aria-labelledby={`${id}-fila`} className="mt-6">
            <h2 id={`${id}-fila`} className="mb-3 text-h3">
              Fila de capítulos
            </h2>
            {iniciado ? (
              <ol className="m-0 grid list-none gap-2 p-0">
                {capitulos.map((capitulo) => {
                  const pronto = concluido(capitulo);
                  const lendo = capitulo === atual;
                  const aberto = capitulo === noPlayer;
                  return (
                    <li key={capitulo.id} data-capitulo={capitulo.id} className={ROW_CLASS}>
                      <div className="flex min-h-(--tap) items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className={NOME_CLASS}>
                            {capitulo.nome}: {capitulo.titulo}
                          </p>
                          <p className={DADO_CLASS}>
                            {capitulo.qualidade} ·{' '}
                            <span
                              data-testid="situacao"
                              className={pronto ? 'text-success' : lendo ? 'text-accent' : ''}
                            >
                              {pronto ? 'Concluído' : lendo ? 'Em andamento' : 'Na fila'}
                            </span>
                          </p>
                        </div>
                        {pronto && (
                          <button
                            type="button"
                            aria-label={`${aberto ? 'No player' : 'Pôr no player'}: ${capitulo.nome}`}
                            aria-disabled={aberto}
                            onClick={() => dispatch({ type: 'porNoPlayer', capitulo: capitulo.id })}
                            className={`${SECONDARY_CLASS} flex-none`}
                          >
                            {aberto ? 'No player' : 'Pôr no player'}
                          </button>
                        )}
                      </div>
                      <dl className="mt-2 mb-0 text-small">
                        {ETAPAS.map(({ id: etapa, nome }, indice) => (
                          <div
                            key={etapa}
                            data-etapa={etapa}
                            className="flex justify-between gap-4"
                          >
                            <dt className="flex-none">{nome}</dt>
                            <dd
                              className={`m-0 text-right ${capitulo.leituras[indice] ? 'text-text' : 'text-muted'}`}
                            >
                              {textoDaEtapa(capitulo, indice, lendo)}
                            </dd>
                          </div>
                        ))}
                      </dl>
                      {capitulo.leituras[1]?.decisao === 'próxima etapa' && (
                        <p data-testid="custo" className="mt-2 mb-0 text-small text-warning">
                          Aviso de custo: a API paga cobra pelo uso. Nesta simulação, nada é
                          cobrado.
                        </p>
                      )}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="m-0 text-small text-muted">
                A fila está vazia. Os capítulos entram ao iniciar a conversão.
              </p>
            )}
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
