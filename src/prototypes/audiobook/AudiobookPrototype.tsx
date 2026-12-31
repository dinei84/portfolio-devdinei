import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  type Dispatch,
  type SubmitEvent,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import {
  capituloDoTrecho,
  contarVozes,
  detalharCusto,
  formatarTempo,
  formatarUSD,
  inicioDoTrecho,
  livroAberto,
  mensagemPlayer,
  podePriorizar,
  posicaoNoLivro,
  primeiroTrecho,
  rotuloStatus,
  SALTO_MS,
  totalTrechos,
  vozPremium,
  type AudiobookAction,
  type AudiobookState,
  type Dialogo,
  type Livro,
  type Player,
} from './domain';
import { audiobookReducer, IDIOMAS, INICIAL, PDFS, VELOCIDADES, VOZES } from './fixtures';
import './audiobook.css';

export const RELOGIO_MS = 500;
export const WORKER_MS = 900;

type Enviar = Dispatch<AudiobookAction>;

/** O que o app faz por trás da tela. É comentário da simulação, não parte da interface real. */
function bastidor(livro: Livro): string | null {
  switch (livro.status) {
    case 'uploaded':
      return livro.custoConfirmado
        ? 'O livro voltou para a fila com o custo confirmado. O worker cuida de um livro por vez.'
        : 'O worker cuida de um livro por vez. “Processar agora”, na lista, passa este livro para a frente.';
    case 'extracting':
      return livro.leitor === 'tesseract'
        ? 'Este PDF é uma digitalização, sem texto para copiar. O Tesseract assumiu e está lendo as páginas por OCR.'
        : 'O PyMuPDF está procurando texto no arquivo. Se não achar, o OCR assume.';
    case 'pending_confirmation':
      return 'A estimativa sai do texto real do livro, antes de gerar qualquer áudio. Nada é cobrado sem confirmação.';
    case 'synthesizing':
      if (livro.degradado) {
        return `Estimativa de ${formatarUSD(livro.custo?.total ?? 0)}, acima do teto de US$ 3,00 por livro. O app segue só com a voz local, de graça.`;
      }
      return livro.leitor === 'tesseract'
        ? 'Texto lido por OCR. Cada trecho é gravado assim que fica pronto e já pode ser ouvido.'
        : 'Cada trecho é gravado assim que fica pronto e já pode ser ouvido.';
    case 'paused':
      return 'Outro livro passou na frente. Os trechos prontos ficam gravados e a síntese continua de onde parou.';
    default:
      return null;
  }
}

export function AudiobookPrototype(props: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(audiobookReducer, INICIAL);
  const raiz = useRef<HTMLDivElement>(null);
  const playerRef = useRef<HTMLElement>(null);
  const tocando = state.player?.tocando ?? false;
  const dialogoAberto = state.dialogo !== null;
  const trabalhando = state.livros.some(
    (livro) =>
      livro.status === 'extracting' || livro.status === 'synthesizing' || podePriorizar(livro),
  );

  useEffect(() => {
    if (!tocando) return;
    const timer = setInterval(() => dispatch({ type: 'relogio', ms: RELOGIO_MS }), RELOGIO_MS);
    return () => clearInterval(timer);
  }, [tocando]);

  useEffect(() => {
    if (!trabalhando || dialogoAberto) return;
    const timer = setInterval(() => dispatch({ type: 'cicloWorker' }), WORKER_MS);
    return () => clearInterval(timer);
  }, [trabalhando, dialogoAberto]);

  /** Em coluna única o player fica abaixo da lista: abrir um livro leva até ele. */
  const irParaPlayer = () => {
    requestAnimationFrame(() => {
      const secao = playerRef.current;
      if (!secao || window.matchMedia?.('(min-width: 1024px)').matches !== false) return;
      const suave = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;
      secao.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' });
    });
  };

  /** Atalhos do app: setas trocam de trecho e espaço toca ou pausa, só dentro do protótipo. */
  const aoTeclar = (event: KeyboardEvent<HTMLDivElement>) => {
    const alvo = event.target as HTMLElement;
    if (dialogoAberto || /^(INPUT|SELECT|TEXTAREA)$/.test(alvo.tagName)) return;
    if (event.key === 'ArrowLeft') dispatch({ type: 'anterior' });
    else if (event.key === 'ArrowRight') dispatch({ type: 'proximo' });
    else if (event.key === ' ' && alvo.tagName !== 'BUTTON') dispatch({ type: 'alternarPlay' });
    else return;
    event.preventDefault();
  };

  const livro = livroAberto(state);
  const semPlayer = !livro && !state.naoEncontrado;

  return (
    <PrototypeShell {...props} onReset={() => dispatch({ type: 'reset' })}>
      <div
        ref={raiz}
        className={`app-audiobook${semPlayer ? ' sem-player' : ''}`}
        onKeyDown={aoTeclar}
      >
        <div className="conteudo" inert={dialogoAberto}>
          <header className="topo">
            <h2 className="titulo-app">Audiobook Player</h2>
            <p className="simulacao">
              Simulação: nenhum arquivo é enviado e nenhum som é tocado. O processamento está
              acelerado.
            </p>
          </header>

          <div className="coluna coluna-livros">
            <EnviarPdf state={state} dispatch={dispatch} />
            <MeusLivros state={state} dispatch={dispatch} aoAbrir={irParaPlayer} />
            <AbrirExistente state={state} dispatch={dispatch} aoAbrir={irParaPlayer} />
          </div>

          {!semPlayer && (
            <section ref={playerRef} className="coluna coluna-player" aria-label="Player">
              {livro && state.player ? (
                <PlayerDoLivro livro={livro} player={state.player} dispatch={dispatch} />
              ) : (
                <>
                  <h3 className="titulo-livro">Livro: {state.naoEncontrado}</h3>
                  <p>Erro: Livro não encontrado</p>
                </>
              )}
            </section>
          )}

          {livro && state.player && (
            <Controles
              livro={livro}
              player={state.player}
              velocidade={state.velocidade}
              dispatch={dispatch}
            />
          )}
        </div>

        {state.dialogo && <Janela dialogo={state.dialogo} raiz={raiz} dispatch={dispatch} />}
        <p role="status" className="so-leitor">
          {state.anuncio}
        </p>
      </div>
    </PrototypeShell>
  );
}

interface PartesProps {
  state: AudiobookState;
  dispatch: Enviar;
}

function EnviarPdf({ state, dispatch }: PartesProps) {
  const { form } = state;
  const arquivo = PDFS.find((pdf) => pdf.id === form.arquivoId);
  const vozes = VOZES[form.idioma];
  const aoEnviar = (event: SubmitEvent) => {
    event.preventDefault();
    dispatch({ type: 'enviar' });
  };

  return (
    <section>
      <h3>Enviar PDF</h3>
      <form className="form-envio" onSubmit={aoEnviar} noValidate>
        <button
          type="button"
          className="campo-arquivo"
          aria-haspopup="dialog"
          aria-describedby={form.erro ? 'ab-status-envio' : undefined}
          onClick={() => dispatch({ type: 'abrirArquivos' })}
        >
          <span className="botao-arquivo">Escolher arquivo</span>
          <span className="nome-arquivo">
            {arquivo ? arquivo.arquivo : 'Nenhum arquivo escolhido'}
          </span>
        </button>
        <label>
          Idioma:
          <select
            value={form.idioma}
            onChange={(e) => dispatch({ type: 'mudarIdioma', idioma: e.target.value })}
          >
            {IDIOMAS.map(([valor, nome]) => (
              <option key={valor} value={valor}>
                {nome}
              </option>
            ))}
          </select>
        </label>
        <label>
          Voz:
          <select
            value={form.voz}
            disabled={!vozes}
            onChange={(e) => dispatch({ type: 'mudarVoz', voz: e.target.value })}
          >
            {vozes ? (
              vozes.map((voz) => <option key={voz}>{voz}</option>)
            ) : (
              <option value="">Padrão do idioma</option>
            )}
          </select>
        </label>
        <label className="opcao-ia">
          <input
            type="checkbox"
            checked={form.normalizar}
            onChange={() => dispatch({ type: 'alternarNormalizar' })}
          />
          Melhorar texto com IA (números e abreviações por extenso)
        </label>
        <button type="submit">Enviar</button>
      </form>
      {form.status && (
        <p id="ab-status-envio" className="status-envio">
          {form.status}
        </p>
      )}
    </section>
  );
}

function MeusLivros({ state, dispatch, aoAbrir }: PartesProps & { aoAbrir: () => void }) {
  return (
    <section>
      <div className="linha-titulo">
        <h3>Meus livros</h3>
        <span className="aviso-lista">{state.avisoLista}</span>
        <button type="button" onClick={() => dispatch({ type: 'atualizarLista' })}>
          Atualizar lista
        </button>
      </div>
      {state.livros.length === 0 && <p>Nenhum livro ainda.</p>}
      <ul className="lista-livros">
        {state.livros.map((livro) => (
          <li key={livro.id}>
            <button
              type="button"
              className="abrir-livro"
              aria-current={livro.id === state.player?.livroId || undefined}
              onClick={() => {
                dispatch({ type: 'abrirLivro', livroId: livro.id });
                aoAbrir();
              }}
            >
              {livro.titulo} — {rotuloStatus(livro.status)} — {livro.criadoEm}
            </button>
            <span className="acoes-livro">
              <button
                type="button"
                disabled={!podePriorizar(livro)}
                onClick={() => dispatch({ type: 'priorizar', livroId: livro.id })}
              >
                Processar agora
              </button>
              <button
                type="button"
                disabled={livro.status !== 'pending_confirmation'}
                onClick={() => {
                  dispatch({ type: 'confirmarCusto', livroId: livro.id });
                  aoAbrir();
                }}
              >
                Confirmar custo
              </button>
              <button
                type="button"
                aria-label={`Deletar ${livro.titulo}`}
                onClick={() => dispatch({ type: 'pedirDeletar', livroId: livro.id })}
              >
                Deletar
              </button>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function AbrirExistente({ state, dispatch, aoAbrir }: PartesProps & { aoAbrir: () => void }) {
  const aoEnviar = (event: SubmitEvent) => {
    event.preventDefault();
    dispatch({ type: 'abrirPorId' });
    if (state.campoAbrir.texto.trim()) aoAbrir();
  };
  return (
    <section>
      <h3>Abrir livro existente</h3>
      <form className="form-abrir" onSubmit={aoEnviar}>
        <input
          type="text"
          placeholder="id do livro"
          aria-label="id do livro"
          value={state.campoAbrir.texto}
          onChange={(e) => dispatch({ type: 'digitarId', texto: e.target.value })}
        />
        <button type="submit">Abrir</button>
      </form>
    </section>
  );
}

interface LivroProps {
  livro: Livro;
  player: Player;
  dispatch: Enviar;
}

function PlayerDoLivro({ livro, player, dispatch }: LivroProps) {
  const total = totalTrechos(livro.capitulos);
  const nota = bastidor(livro);
  const { trecho } = player;
  const atual = trecho === null ? -1 : capituloDoTrecho(livro.capitulos, trecho);
  const vozes = contarVozes(livro);
  const premium = trecho !== null && vozPremium(livro, trecho);

  return (
    <>
      <h3 className="titulo-livro">Livro: {livro.titulo}</h3>
      {livro.status === 'synthesizing' && (
        <progress max={total} value={livro.prontos} aria-label="Progresso da síntese" />
      )}
      <p className="status-player">{mensagemPlayer(livro, player)}</p>
      {livro.status === 'ready' && livro.degradado && (
        <p>Processado com voz local — o custo estimado ultrapassou o teto configurado.</p>
      )}
      {livro.status === 'pending_confirmation' && livro.custo && (
        <div className="caixa-aviso">
          <p>{detalharCusto(livro.custo)}</p>
          <button
            type="button"
            onClick={() => dispatch({ type: 'confirmarCusto', livroId: livro.id })}
          >
            Confirmar custo estimado
          </button>
        </div>
      )}
      {nota && (
        <p className="bastidor">
          <strong>Nos bastidores:</strong> {nota}
        </p>
      )}

      {trecho !== null && (
        <>
          <p className="posicao">
            Capítulo {atual + 1} de {livro.capitulos.length} — {livro.capitulos[atual]?.titulo} ·
            trecho {trecho + 1} de {total}
          </p>
          <div className="linha-motor">
            <p>
              Narrado com{' '}
              <span className={premium ? 'marca-motor pago' : 'marca-motor'}>
                {premium ? 'voz premium' : 'voz local'}
              </span>
            </p>
            <InfoTip
              nome="Escolha da voz"
              texto="Trechos com 3 ou mais frases com “!” ou “?” vão para a voz premium, paga. O resto usa a voz local, de graça. A voz só muda entre um trecho e outro."
            />
          </div>
          {vozes.premium > 0 && (
            <p className="resumo-motor">
              Neste livro: {vozes.local} de {livro.prontos} trechos com voz local · {vozes.premium}{' '}
              de {livro.prontos} trechos com voz premium
            </p>
          )}
        </>
      )}

      {player.retomar && (
        <div className="caixa-aviso caixa-retomar">
          <span>Retomar de onde parou?</span>
          <button type="button" onClick={() => dispatch({ type: 'retomar' })}>
            Retomar
          </button>
          <button type="button" onClick={() => dispatch({ type: 'comecarDoInicio' })}>
            Começar do início
          </button>
        </div>
      )}

      {livro.prontos > 0 && (
        <LinhaDeTempo livro={livro} player={player} total={total} dispatch={dispatch} />
      )}

      {livro.capitulos.length > 0 && livro.custo && (
        <>
          <h4>Capítulos</h4>
          <ul className="lista-capitulos">
            {livro.capitulos.map((capitulo, indice) => {
              const disponivel = primeiroTrecho(livro.capitulos, indice) < livro.prontos;
              return (
                <li key={capitulo.titulo}>
                  <button
                    type="button"
                    disabled={!disponivel}
                    aria-current={indice === atual || undefined}
                    onClick={() => dispatch({ type: 'tocarCapitulo', indice })}
                  >
                    {capitulo.titulo}
                  </button>
                  {indice === atual && <span> ← tocando</span>}
                  {!disponivel && <span> (ainda sintetizando)</span>}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}

function LinhaDeTempo({ livro, player, total, dispatch }: LivroProps & { total: number }) {
  const duracao = inicioDoTrecho(livro.prontos);
  const posicao = posicaoNoLivro(player);
  const parcial =
    livro.prontos < total ? ` do que está pronto (${livro.prontos} de ${total} trechos)` : '';
  return (
    <div className="linha-de-tempo">
      <input
        type="range"
        min={0}
        max={duracao}
        step={1000}
        value={posicao}
        aria-label="Posição no livro"
        aria-valuetext={`${formatarTempo(posicao)} de ${formatarTempo(duracao)}`}
        onChange={(e) => dispatch({ type: 'buscar', ms: Number(e.target.value) })}
      />
      <p className="leitura-tempo">
        <span data-testid="tempo">
          {formatarTempo(posicao)} / {formatarTempo(duracao)}
        </span>
        <span>
          -{formatarTempo(duracao - posicao)}
          {parcial}
        </span>
      </p>
    </div>
  );
}

function Controles({ livro, player, velocidade, dispatch }: LivroProps & { velocidade: number }) {
  const { trecho } = player;
  const parado = trecho === null;
  return (
    <div className="controles" role="group" aria-label="Controles do player">
      <button
        type="button"
        disabled={parado || trecho === 0}
        onClick={() => dispatch({ type: 'anterior' })}
      >
        <span aria-hidden="true">◀&#xFE0E; </span>Anterior
      </button>
      <button
        type="button"
        disabled={parado}
        aria-label="↺ 15s, voltar 15 segundos"
        onClick={() => dispatch({ type: 'pular', ms: -SALTO_MS })}
      >
        ↺ 15s
      </button>
      <button
        type="button"
        className="play"
        disabled={parado}
        aria-pressed={player.tocando}
        onClick={() => dispatch({ type: 'alternarPlay' })}
      >
        Play/Pause
      </button>
      <button
        type="button"
        disabled={parado}
        aria-label="15s ↻, avançar 15 segundos"
        onClick={() => dispatch({ type: 'pular', ms: SALTO_MS })}
      >
        15s ↻
      </button>
      <button
        type="button"
        disabled={parado || trecho + 1 >= livro.prontos}
        onClick={() => dispatch({ type: 'proximo' })}
      >
        Próximo<span aria-hidden="true"> ▶&#xFE0E;</span>
      </button>
      <label>
        Velocidade:
        <select
          value={velocidade}
          onChange={(e) =>
            dispatch({ type: 'mudarVelocidade', velocidade: Number(e.target.value) })
          }
        >
          {VELOCIDADES.map(([valor, nome]) => (
            <option key={valor} value={valor}>
              {nome}
            </option>
          ))}
        </select>
      </label>
      <span className="estado-simulado">
        {player.tocando ? 'Tocando, sem som' : 'Parado'}
        <small> (simulação)</small>
      </span>
    </div>
  );
}

interface JanelaProps {
  dialogo: Dialogo;
  raiz: RefObject<HTMLDivElement | null>;
  dispatch: Enviar;
}

/** Faz o papel das janelas do navegador que o app usa: escolher arquivo, confirm e alert. */
function Janela({ dialogo, raiz, dispatch }: JanelaProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { tipo } = dialogo;

  // Abre no centro do que está visível: no celular o protótipo é mais alto que a tela.
  useLayoutEffect(() => {
    const janela = ref.current;
    const app = raiz.current;
    if (!janela || !app) return;
    const area = app.getBoundingClientRect();
    const centro = (Math.max(area.top, 0) + Math.min(area.bottom, window.innerHeight)) / 2;
    const top = centro - area.top - janela.offsetHeight / 2;
    janela.style.top = `${Math.max(12, Math.min(top, area.height - janela.offsetHeight - 12))}px`;
  }, [raiz, tipo]);

  // Foco entra na janela e volta para quem a abriu.
  useEffect(() => {
    const antes = document.activeElement;
    return () => {
      requestAnimationFrame(() => {
        if (antes instanceof HTMLElement && antes.isConnected) antes.focus({ preventScroll: true });
      });
    };
  }, []);
  useEffect(() => {
    ref.current?.querySelector('button')?.focus({ preventScroll: true });
  }, [tipo]);

  const fechar = () => dispatch({ type: 'fecharDialogo' });
  const conteudo: Record<Dialogo['tipo'], () => ReactNode> = {
    arquivos: () => (
      <>
        <h3 id="ab-janela">Escolher PDF de exemplo</h3>
        <ul>
          {PDFS.map((pdf) => (
            <li key={pdf.id}>
              <button
                type="button"
                className="arquivo"
                onClick={() => dispatch({ type: 'escolherArquivo', arquivoId: pdf.id })}
              >
                {pdf.arquivo}
                <small>{pdf.descricao}</small>
              </button>
            </li>
          ))}
        </ul>
        <div className="acoes-janela">
          <button type="button" onClick={fechar}>
            Cancelar
          </button>
        </div>
      </>
    ),
    deletar: () => (
      <>
        <p id="ab-janela">Deletar este livro? O áudio e o PDF serão removidos.</p>
        <div className="acoes-janela">
          <button type="button" onClick={fechar}>
            Cancelar
          </button>
          <button type="button" onClick={() => dispatch({ type: 'deletar' })}>
            OK
          </button>
        </div>
      </>
    ),
    alerta: () => (
      <>
        <p id="ab-janela">{dialogo.tipo === 'alerta' && dialogo.texto}</p>
        <div className="acoes-janela">
          <button type="button" onClick={fechar}>
            OK
          </button>
        </div>
      </>
    ),
  };

  return (
    <div
      className="fundo-janela"
      onKeyDown={(event) => {
        if (event.key === 'Escape') fechar();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) fechar();
      }}
    >
      <div
        ref={ref}
        className="janela"
        role={tipo === 'arquivos' ? 'dialog' : 'alertdialog'}
        aria-modal="true"
        aria-labelledby="ab-janela"
      >
        {conteudo[tipo]()}
      </div>
    </div>
  );
}
