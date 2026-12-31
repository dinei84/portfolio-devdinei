import { useEffect, useRef, useState, type CSSProperties, type SubmitEvent } from 'react';
import {
  classificar,
  DIFICULDADES,
  duracaoDaFase,
  mascara,
  MAXIMO_DEMORA,
  PASSO_DEMORA_PONTOS,
  punicaoPorDemora,
  ROTULO,
  SEGUNDOS_PARA_COMECAR,
  VALOR,
  type Acao,
  type Dificuldade,
  type Estado,
  type Regras,
} from './domain';
import { BORRACHA, CORES, PONTAS, type Ferramenta, type Prancheta } from './drawing';
import { VISITANTE } from './fixtures';
import { Folha } from './Folha';
import {
  AjudaIcon,
  BorrachaIcon,
  BotaoConfirmar,
  BotaoConvidar,
  Convite,
  DesfazerIcon,
  EnviarIcon,
  Janela,
  LixeiraIcon,
  TrofeuIcon,
  useAparelho,
  useStatus,
} from './ui';

interface Props {
  estado: Estado;
  dispatch(acao: Acao): void;
  prancheta: Prancheta;
}
type SoEstado = Pick<Props, 'estado'>;

const FERRAMENTA_INICIAL: Ferramenta = { cor: 0, ponta: 1 };
const NOMES_DAS_CORES = [
  'Preto',
  'Borracha',
  'Vermelho',
  'Laranja',
  'Amarelo',
  'Verde',
  'Azul-claro',
  'Anil',
  'Rosa',
  'Marrom',
];
const NOMES_DAS_PONTAS = ['Ponta fina', 'Ponta média', 'Ponta grossa', 'Ponta muito grossa'];

const comSinal = (pontos: number) => (pontos < 0 ? `−${-pontos}` : `+${pontos}`);
const juntar = (nomes: string[]) =>
  nomes.length < 2 ? nomes.join('') : `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1) ?? ''}`;
const nomeDe = ({ jogadores }: Estado, id: string) =>
  jogadores.find((jogador) => jogador.id === id)?.nome ?? '';

type JanelaAberta = 'ajuda' | 'convite' | 'placar' | null;

/** A partida como um jogador a vê: quem desenha e quem adivinha recebem telas diferentes. */
export function Rabisco(props: Props) {
  const { estado, dispatch } = props;
  const { eu } = useAparelho();
  const { fase, vez, desenhista } = estado;
  const [aberta, setAberta] = useState<JanelaAberta>(null);
  const janela = fase === 'fim' && aberta !== 'convite' ? null : aberta;
  const fechar = () => setAberta(null);
  const papel = eu === desenhista ? 'drawer' : 'guesser';
  const FASE = { sala: '', escolha: 'choosing', desenho: 'drawing', revelacao: 'reveal', fim: '' };

  return (
    <>
      <div className="gf-conteudo" inert={janela !== null}>
        {fase === 'fim' ? (
          <Fim estado={estado} dispatch={dispatch} onConvidar={() => setAberta('convite')} />
        ) : (
          <div className={`rabisco rabisco--${FASE[fase]} rabisco--${papel}`}>
            <div className="rabisco__layout">
              <Topo estado={estado} onAbrir={setAberta} />
              {fase === 'escolha' && <Escolha key={vez} {...props} />}
              {(fase === 'desenho' || fase === 'revelacao') && <PlacarAoVivo estado={estado} />}
              {fase === 'desenho' && <Desenho key={vez} {...props} />}
              {fase === 'revelacao' && <Revelacao {...props} />}
            </div>
            {fase === 'desenho' && papel === 'guesser' && (
              <AvisoDeQuemDesenha key={vez} estado={estado} />
            )}
            <Comemoracao estado={estado} />
          </div>
        )}
      </div>
      {janela === 'ajuda' && (
        <Janela titulo="Como se joga" onFechar={fechar}>
          <Ajuda regras={estado.regras} />
        </Janela>
      )}
      {janela === 'convite' && (
        <Janela titulo="Convidar" onFechar={fechar}>
          <Convite titulo="h4" />
        </Janela>
      )}
      {janela === 'placar' && (
        <Janela titulo="Placar" onFechar={fechar}>
          <Placar estado={estado} />
          {eu === VISITANTE && (
            <div className="dialog__actions">
              <BotaoConfirmar
                className="button button--quiet"
                pergunta="Encerrar para todos?"
                onConfirmar={() => dispatch({ type: 'voltarParaSala' })}
              >
                Encerrar partida
              </BotaoConfirmar>
            </div>
          )}
        </Janela>
      )}
    </>
  );
}

// ---------- Topo ----------

function Topo({ estado, onAbrir }: SoEstado & { onAbrir(janela: JanelaAberta): void }) {
  const { eu } = useAparelho();
  return (
    <div className="topbar">
      <p className="topbar__round">
        Rodada {estado.rodada}/{estado.regras.rodadas}
      </p>
      <Tempo key={estado.fase + estado.vez} estado={estado} />
      <div className="topbar__actions">
        <button
          type="button"
          className="button button--quiet button--icon"
          onClick={() => onAbrir('ajuda')}
          aria-label="Como se joga"
        >
          <AjudaIcon />
        </button>
        {eu === VISITANTE && <BotaoConvidar onAbrir={() => onAbrir('convite')} />}
        <button
          type="button"
          className="button button--quiet button--icon"
          onClick={() => onAbrir('placar')}
          aria-label="Ver placar e opções"
        >
          <TrofeuIcon />
        </button>
      </div>
    </div>
  );
}

/** Só o último quarto da fase, e nunca mais que isto, é "correria". */
const CORRERIA_SEGUNDOS = 10;

/** O giz de cera se gasta conforme o tempo passa. */
function Tempo({ estado }: SoEstado) {
  const status = useStatus();
  const total = duracaoDaFase(estado);
  const restante = Math.max(0, estado.prazo - estado.agora);
  const segundos = Math.ceil(restante / 1000);
  const correria = segundos <= Math.min(CORRERIA_SEGUNDOS, total / 4);
  return (
    <div
      className={`timer ${correria ? 'timer--hurry' : ''}`}
      role="timer"
      aria-label={`Tempo restante: ${segundos} segundos`}
    >
      <div className="timer__track">
        <div className="timer__crayon" style={{ width: `${restante / (total * 10)}%` }} />
      </div>
      <span className="timer__seconds">{segundos}</span>
      <span className="sr-only" role={status}>
        {correria && total >= CORRERIA_SEGUNDOS * 4 && segundos > 0 ? 'Últimos 10 segundos' : ''}
      </span>
    </div>
  );
}

/** Placar de uma linha, sempre à vista no celular. */
function PlacarAoVivo({ estado }: SoEstado) {
  const { eu } = useAparelho();
  return (
    <ul className="live" aria-label="Placar ao vivo">
      {classificar(estado.jogadores).map(({ id, nome, pontos, posicao }) => (
        <li
          key={id}
          className={`live__player ${id === eu ? 'live__player--me' : ''} ${estado.acertaram.includes(id) ? 'live__player--guessed' : ''}`}
        >
          <span>{posicao}º</span> <span className="live__name">{nome}</span>
          {id === estado.desenhista && (
            <span role="img" aria-label="desenhando">
              ✏️
            </span>
          )}{' '}
          <strong key={pontos} className="live__score">
            {pontos}
          </strong>
        </li>
      ))}
    </ul>
  );
}

function Placar({ estado }: SoEstado) {
  const { eu } = useAparelho();
  return (
    <ul className="scores">
      {classificar(estado.jogadores).map(({ id, nome, pontos, posicao }) => {
        const ganho = estado.pontosDaVez[id] ?? 0;
        return (
          <li key={id} className={`score ${id === eu ? 'score--me' : ''}`}>
            <span className="score__position">{posicao}º</span>
            <span className="score__name">
              {nome}
              {id === eu && <small> você</small>}
            </span>
            {ganho !== 0 && (
              <span className={`score__gain ${ganho < 0 ? 'score__gain--loss' : ''}`}>
                {comSinal(ganho)}
              </span>
            )}
            <span className="score__total">{pontos}</span>
          </li>
        );
      })}
    </ul>
  );
}

/** Em telas largas o placar fica sempre à vista. */
const PlacarAoLado = ({ estado }: SoEstado) => (
  <section className="side__scores" aria-label="Placar">
    <Placar estado={estado} />
  </section>
);

const Etiqueta = ({ dificuldade }: { dificuldade: Dificuldade }) => (
  <span className={`tag tag--${dificuldade}`}>{ROTULO[dificuldade]}</span>
);

// ---------- Escolha da palavra ----------

function Escolha({ estado, dispatch }: Props) {
  const { eu } = useAparelho();
  const { opcoes, marcada, desenhista, regras } = estado;
  if (eu !== desenhista) {
    return (
      <div className="choosing">
        <h2>{nomeDe(estado, desenhista)} está escolhendo a palavra</h2>
        <p className="choosing__theme">
          Tema: <strong>{regras.tema}</strong>
        </p>
        <Placar estado={estado} />
      </div>
    );
  }
  return (
    <div className="choosing">
      <h2>Sua vez! O que você vai desenhar?</h2>
      <div className="choosing__options">
        {opcoes.map((opcao, indice) => (
          <button
            key={opcao.texto}
            type="button"
            className={`word-card word-card--${opcao.dificuldade}`}
            aria-pressed={marcada === indice}
            onClick={() => dispatch({ type: 'marcar', jogador: eu, indice })}
          >
            <strong>{opcao.texto}</strong>
            <span className="word-card__about">{opcao.tema}</span>
            <Etiqueta dificuldade={opcao.dificuldade} />
            <span className="word-card__points">{VALOR[opcao.dificuldade]} pts</span>
          </button>
        ))}
      </div>
      <button
        type="button"
        className="button choosing__ready"
        disabled={marcada === null}
        onClick={() => dispatch({ type: 'escolher', jogador: eu })}
      >
        {marcada === null ? 'Escolha uma palavra' : 'PRONTO!'}
      </button>
    </div>
  );
}

// ---------- Desenho e palpites ----------

function Desenho({ estado, dispatch, prancheta }: Props) {
  const { eu } = useAparelho();
  const status = useStatus();
  const [ferramenta, setFerramenta] = useState(FERRAMENTA_INICIAL);
  if (eu === estado.desenhista) {
    return (
      <>
        <PalavraDaVez estado={estado} />
        <Folha prancheta={prancheta} ferramenta={ferramenta} rotulo="Sua folha de desenho" />
        <div className="side">
          <Conversa estado={estado} />
          <Estojo
            ferramenta={ferramenta}
            onMudar={setFerramenta}
            onDesfazer={() => prancheta.desfazer()}
            onLimpar={() => prancheta.limpar()}
          />
          <PlacarAoLado estado={estado} />
        </div>
      </>
    );
  }
  return (
    <>
      <PalavraDaVez estado={estado} />
      <Folha prancheta={prancheta} rotulo={`Desenho de ${nomeDe(estado, estado.desenhista)}`} />
      <div className="side">
        <Conversa estado={estado} />
        {estado.acertaram.includes(eu) ? (
          <p className="watching" role={status}>
            Você acertou! {comSinal(estado.pontosDaVez[eu] ?? 0)}. Agora é só assistir.
          </p>
        ) : (
          <>
            <Retorno estado={estado} />
            <Palpite onPalpite={(texto) => dispatch({ type: 'palpite', jogador: eu, texto })} />
          </>
        )}
        <PlacarAoLado estado={estado} />
      </div>
    </>
  );
}

/** O que este jogador pode saber da palavra agora: ela inteira ou só os espaços. */
function PalavraDaVez({ estado }: SoEstado) {
  const { eu } = useAparelho();
  const { palavra, desenhista, comecarAte, agora } = estado;
  if (!palavra) return null;
  const desenho = eu === desenhista;
  const atraso = comecarAte === null ? 0 : agora - comecarAte;
  const punicao = punicaoPorDemora(atraso);
  return (
    <div className="prompt">
      {desenho ? (
        <p className="prompt__word">
          <span className="sr-only">Desenhe: </span>
          {palavra.texto}
        </p>
      ) : (
        <Mascara texto={mascara(palavra.texto)} />
      )}
      <p className="prompt__about">
        <span>{palavra.tema}</span>
        <Etiqueta dificuldade={palavra.dificuldade} />
        {desenho && comecarAte !== null && (
          <strong className={`start-warning ${punicao > 0 ? 'start-warning--late' : ''}`}>
            {punicao > 0
              ? `Demorou: −${punicao}!`
              : `Comece em ${Math.min(SEGUNDOS_PARA_COMECAR, Math.ceil(-atraso / 1000))} s`}
          </strong>
        )}
      </p>
    </div>
  );
}

function Mascara({ texto }: { texto: string }) {
  const tamanhos = texto.split(/[\s-]+/).map((parte) => String(parte.length));
  return (
    <p
      className="mask"
      role="img"
      aria-label={`${tamanhos.length === 1 ? 'Palavra' : 'Palavras'} com ${juntar(tamanhos)} letras`}
      style={{ '--length': texto.length } as CSSProperties}
    >
      {[...texto].map((letra, indice) => (
        <span key={indice} className={letra === '_' ? 'mask__letter' : 'mask__gap'}>
          {letra === '_' ? '' : letra}
        </span>
      ))}
    </p>
  );
}

function Conversa({ estado }: SoEstado) {
  const { eu } = useAparelho();
  return (
    <section className="feed" aria-label="Palpites">
      {estado.conversa.length === 0 && <p className="hint">Os palpites aparecem aqui.</p>}
      {/* Do mais novo para o mais antigo, desenhados de baixo para cima: fica sempre preso ao último. */}
      <ul>
        {[...estado.conversa].reverse().map((item) => (
          <li key={item.id} className={item.tipo === 'acerto' ? 'feed__correct' : ''}>
            <strong>{item.jogador === eu ? 'Você' : item.nome}</strong>{' '}
            {item.tipo === 'acerto' ? `acertou! +${item.pontos}` : item.texto}
          </li>
        ))}
      </ul>
    </section>
  );
}

const RETORNO = {
  certo: ['correct', 'Acertou!'],
  quase: ['close', 'Quase! Está muito perto.'],
  errado: ['wrong', 'Ainda não. Tente outra!'],
} as const;

function Retorno({ estado }: SoEstado) {
  const { eu } = useAparelho();
  const status = useStatus();
  const ultimo = estado.ultimoPalpite[eu];
  return (
    <div className="feedback" role={status}>
      {ultimo && (
        <p
          key={ultimo.id}
          className={`feedback__text feedback__text--${RETORNO[ultimo.resultado][0]}`}
        >
          {RETORNO[ultimo.resultado][1]}
        </p>
      )}
    </div>
  );
}

function Palpite({ onPalpite }: { onPalpite(texto: string): void }) {
  const [texto, setTexto] = useState('');
  const campo = useRef<HTMLInputElement>(null);
  const enviar = (event: SubmitEvent) => {
    event.preventDefault();
    if (texto.trim()) onPalpite(texto.trim());
    setTexto('');
    campo.current?.focus(); // o teclado do celular continua aberto
  };
  return (
    <form className="guess" onSubmit={enviar}>
      <input
        ref={campo}
        value={texto}
        onChange={(event) => setTexto(event.target.value)}
        maxLength={60}
        aria-label="Seu palpite"
        placeholder="O que é isso?"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="none"
        spellCheck={false}
        enterKeyHint="send"
      />
      {/* Sem isto, tocar no botão tira o foco do campo e fecha o teclado. */}
      <button
        type="submit"
        className="button"
        aria-label="Enviar palpite"
        onPointerDown={(event) => event.preventDefault()}
        onMouseDown={(event) => event.preventDefault()}
      >
        <EnviarIcon />
      </button>
    </form>
  );
}

// ---------- Estojo ----------

interface EstojoProps {
  ferramenta: Ferramenta;
  onMudar(ferramenta: Ferramenta): void;
  onDesfazer(): void;
  onLimpar(): void;
}

function Estojo({ ferramenta, onMudar, onDesfazer, onLimpar }: EstojoProps) {
  return (
    <div className="tools" role="group" aria-label="Materiais de desenho">
      {CORES.map(
        (cor, indice) =>
          indice !== BORRACHA && (
            <button
              key={cor}
              type="button"
              className="tool tool--crayon"
              style={{ color: cor }}
              aria-label={NOMES_DAS_CORES[indice]}
              aria-pressed={ferramenta.cor === indice}
              onClick={() => onMudar({ ...ferramenta, cor: indice })}
            >
              <Giz />
            </button>
          ),
      )}
      <button
        type="button"
        className="tool"
        aria-label="Borracha"
        aria-pressed={ferramenta.cor === BORRACHA}
        onClick={() => onMudar({ ...ferramenta, cor: BORRACHA })}
      >
        <BorrachaIcon />
      </button>
      {PONTAS.map((ponta, indice) => (
        <button
          key={ponta}
          type="button"
          className="tool"
          aria-label={NOMES_DAS_PONTAS[indice]}
          aria-pressed={ferramenta.ponta === indice}
          onClick={() => onMudar({ ...ferramenta, ponta: indice })}
        >
          <span className="tool__dot" style={{ width: 4 + indice * 7, height: 4 + indice * 7 }} />
        </button>
      ))}
      <button type="button" className="tool" aria-label="Desfazer" onClick={onDesfazer}>
        <DesfazerIcon />
      </button>
      <BotaoConfirmar
        className="tool"
        rotulo="Limpar tudo"
        pergunta="Limpar?"
        onConfirmar={onLimpar}
      >
        <LixeiraIcon />
      </BotaoConfirmar>
    </div>
  );
}

const Giz = () => (
  <svg viewBox="0 0 26 44" aria-hidden="true">
    <path
      d="M10.5 3.5c1.5-1.5 3.5-1.5 5 0L20 14v30H6V14Z"
      fill="currentColor"
      stroke="#232a45"
      strokeWidth="1.5"
    />
    <path
      d="M6 20c5 1.5 9 1.5 14 0M6 25c5 1.5 9 1.5 14 0"
      fill="none"
      stroke="#fff"
      strokeOpacity=".75"
      strokeWidth="1.5"
    />
  </svg>
);

// ---------- Fim da vez ----------

function Revelacao({ estado, dispatch, prancheta }: Props) {
  const { eu } = useAparelho();
  const status = useStatus();
  const { palavra, pontosDaVez, demora, desenhista, acertaram } = estado;
  const ganhos = Object.entries(pontosDaVez)
    .filter(([id, pontos]) => pontos !== 0 || (demora > 0 && id === desenhista))
    .sort(([, a], [, b]) => b - a);
  return (
    <>
      <div className="prompt reveal__word" role={status}>
        <p>A palavra era</p>
        <p className="prompt__word">{palavra?.texto}</p>
      </div>
      <Folha prancheta={prancheta} rotulo={`Desenho de ${nomeDe(estado, desenhista)}`} />
      <div className="side">
        {acertaram.length === 0 && <p className="gains__none">Ninguém acertou desta vez.</p>}
        {ganhos.length > 0 && (
          <ul className="gains" aria-label="Pontos do turno">
            {ganhos.map(([id, pontos]) => (
              <li key={id}>
                <span>
                  {id === eu ? 'Você' : nomeDe(estado, id)}
                  {id === desenhista && (
                    <small> desenhou{demora > 0 && ` (−${demora} por demorar)`}</small>
                  )}
                </span>
                <strong className={pontos < 0 ? 'gains__loss' : undefined}>
                  {comSinal(pontos)}
                </strong>
              </li>
            ))}
          </ul>
        )}
        {eu === VISITANTE && (
          <button
            type="button"
            className="button reveal__next"
            onClick={() => dispatch({ type: 'continuar' })}
          >
            Continuar agora
          </button>
        )}
        <PlacarAoLado estado={estado} />
      </div>
    </>
  );
}

function Fim({ estado, dispatch, onConvidar }: Omit<Props, 'prancheta'> & { onConvidar(): void }) {
  const { eu } = useAparelho();
  const status = useStatus();
  const colocados = classificar(estado.jogadores);
  const vencedores = colocados.filter(({ posicao }) => posicao === 1).map(({ nome }) => nome);
  const [primeiro, segundo, terceiro] = colocados;
  return (
    <div className="finished">
      <h2 className="podium__title">
        {vencedores.length === 1
          ? `${juntar(vencedores)} venceu!`
          : `Empate entre ${juntar(vencedores)}!`}
      </h2>
      <ol className="podium">
        {/* Segundo, primeiro e terceiro, como num pódio de verdade. */}
        {[segundo, primeiro, terceiro].map(
          (colocado) =>
            colocado && (
              <li key={colocado.id} className={`podium__step podium__step--${colocado.posicao}`}>
                <span className="podium__name">{colocado.nome}</span>
                <span className="podium__block">
                  <strong>{colocado.posicao}º</strong>
                  <span>{colocado.pontos} pts</span>
                </span>
              </li>
            ),
        )}
      </ol>
      <Placar estado={estado} />
      <div className="finished__actions">
        {eu === VISITANTE ? (
          <>
            <button type="button" className="button" onClick={() => dispatch({ type: 'comecar' })}>
              Jogar de novo
            </button>
            <button
              type="button"
              className="button button--quiet"
              onClick={() => dispatch({ type: 'voltarParaSala' })}
            >
              Escolher outro jogo
            </button>
            <BotaoConvidar texto="Convidar" onAbrir={onConvidar} />
          </>
        ) : (
          <p role={status}>O anfitrião escolhe o próximo jogo.</p>
        )}
      </div>
    </div>
  );
}

// ---------- Avisos por cima da folha ----------

const AVISO_MS = 2500;
const FESTA_MS = 3000;
const PECAS = ['🎉', '🎊', '⭐', '🎈', '✨', '🥳'];
const QUANTAS_PECAS = 24;

/** Anúncio rápido de quem começou a desenhar. Montado de novo a cada vez. */
function AvisoDeQuemDesenha({ estado }: SoEstado) {
  const status = useStatus();
  const [visivel, setVisivel] = useState(true);
  useEffect(() => {
    const espera = setTimeout(() => setVisivel(false), AVISO_MS);
    return () => clearTimeout(espera);
  }, []);
  return (
    <div className="drawer-notice" role={status}>
      {visivel && (
        <p className="drawer-notice__card">
          <span aria-hidden="true">✏️</span>
          <strong>{nomeDe(estado, estado.desenhista)}</strong> está desenhando!
          <small>Tema: {estado.palavra?.tema}</small>
        </p>
      )}
    </div>
  );
}

/** Festa na tela de todos, com o nome de quem acabou de acertar. */
function Comemoracao({ estado }: SoEstado) {
  const { eu } = useAparelho();
  const status = useStatus();
  const ultimo = estado.conversa.findLast((item) => item.tipo === 'acerto');
  const id = ultimo?.id ?? 0;
  const [encerrada, setEncerrada] = useState(id);
  useEffect(() => {
    const espera = setTimeout(() => setEncerrada(id), FESTA_MS);
    return () => clearTimeout(espera);
  }, [id]);
  const festa = ultimo && ultimo.id > encerrada;
  return (
    <div className="celebration" role={status}>
      {festa && (
        <div key={ultimo.id}>
          {Array.from({ length: QUANTAS_PECAS }, (_, indice) => (
            <span
              key={indice}
              className="celebration__piece"
              style={estiloDaPeca(indice)}
              aria-hidden="true"
            >
              {PECAS[indice % PECAS.length]}
            </span>
          ))}
          <p className="celebration__banner">
            <span className="celebration__emoji" aria-hidden="true">
              🎉
            </span>
            <span>{ultimo.jogador === eu ? 'Você' : ultimo.nome} acertou!</span>
          </p>
        </div>
      )}
    </div>
  );
}

/** Espalha sem sorteio: passos primos entre si não formam desenho visível. */
const estiloDaPeca = (indice: number) =>
  ({
    '--x': `${(indice * 37) % 100}%`,
    '--size': `${1.2 + ((indice * 5) % 7) / 5}rem`,
    '--time': `${1.6 + ((indice * 3) % 5) / 5}s`,
    '--delay': `${((indice * 7) % 10) / 20}s`,
    '--drift': `${((indice * 29) % 80) - 40}px`,
    '--spin': `${((indice * 113) % 720) - 360}deg`,
  }) as CSSProperties;

// ---------- Como se joga ----------

const Ajuda = ({ regras }: { regras: Regras }) => (
  <div className="help">
    <p>
      Um desenha e todos os outros adivinham. Tema: <strong>{regras.tema}</strong>.
    </p>
    <h4>Quem desenha</h4>
    <ul>
      <li>
        Escolhe uma de três palavras e tem {regras.segundos} segundos para desenhar. Não vale
        escrever.
      </li>
      <li>
        Precisa começar em {SEGUNDOS_PARA_COMECAR} segundos. Depois disso perde{' '}
        {PASSO_DEMORA_PONTOS} pontos, e mais {PASSO_DEMORA_PONTOS} a cada 5 segundos parado, até{' '}
        {MAXIMO_DEMORA}.
      </li>
      <li>Ganha até metade do valor da palavra: quanto mais gente acertar, melhor.</li>
    </ul>
    <h4>Quem adivinha</h4>
    <ul>
      <li>Palpite à vontade: errar não tira pontos, e acentos não importam.</li>
      <li>Quanto antes acertar, mais pontos. No fim do tempo, a palavra vale metade.</li>
      <li>“Quase!” só aparece para você. Se acertar, não conte a ninguém.</li>
    </ul>
    <h4>Quanto vale a palavra</h4>
    <ul className="help__points">
      {DIFICULDADES.map((dificuldade) => (
        <li key={dificuldade}>
          <Etiqueta dificuldade={dificuldade} /> {VALOR[dificuldade]}
        </li>
      ))}
    </ul>
  </div>
);
