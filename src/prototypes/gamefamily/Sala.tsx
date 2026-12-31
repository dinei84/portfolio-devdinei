import { SORTIDO, TEMAS, type Acao, type Estado, type Regras } from './domain';
import { VISITANTE } from './fixtures';
import { Convite, Opcoes, useAparelho, useStatus } from './ui';

const MODOS = [
  { valor: 'individual', rotulo: 'Individual' },
  { valor: 'equipes', rotulo: 'Equipes', fora: true },
] as const;
const OPCOES_DE_TEMA = ([SORTIDO, ...TEMAS] as const).map((valor) => ({ valor, rotulo: valor }));
const RODADAS = [1, 2, 3, 4, 5].map((valor) => ({ valor, rotulo: String(valor) }));
const TEMPOS = ([60, 90, 120] as const).map((valor) => ({ valor, rotulo: `${valor} s` }));

/** A sala antes da partida: convite, quem entrou e as regras, que só o anfitrião muda. */
export function Sala({ estado, dispatch }: { estado: Estado; dispatch(acao: Acao): void }) {
  const { eu } = useAparelho();
  const status = useStatus();
  const { jogadores, regras } = estado;
  const anfitriao = eu === VISITANTE;
  return (
    <div className="lobby">
      <Convite />

      <section className="sheet lobby__players">
        <h3>Quem está na sala ({jogadores.length})</h3>
        <ul className="players">
          {jogadores.map(({ id, nome }, indice) => {
            const notas = [id === eu && 'você', id === VISITANTE && 'anfitrião'].filter(Boolean);
            return (
              <li key={id} className="player">
                <span className="player__mark" data-color={indice} aria-hidden="true">
                  {nome[0]}
                </span>
                <span className={`player__name ${notas.length === 0 ? 'player__name--alone' : ''}`}>
                  {nome}
                </span>
                {notas.length > 0 && <span className="player__notes">{notas.join(', ')}</span>}
              </li>
            );
          })}
        </ul>
      </section>

      <section className="sheet lobby__settings">
        <h3>{anfitriao ? 'Escolha o jogo' : 'Rabisco'}</h3>
        {anfitriao ? (
          <>
            <EscolhaDoJogo />
            <FormularioDeRegras
              regras={regras}
              onMudar={(novas) => dispatch({ type: 'regras', regras: novas })}
            />
          </>
        ) : (
          <>
            <dl className="settings-summary">
              <Regra nome="Modo" valor="Individual" />
              <Regra nome="Tema" valor={regras.tema} />
              <Regra nome="Rodadas" valor={regras.rodadas} />
              <Regra nome="Tempo" valor={`${regras.segundos} s`} />
            </dl>
            <p className="hint">
              Um desenha e todos os outros tentam adivinhar. Só o anfitrião muda as regras.
            </p>
          </>
        )}
      </section>

      <div className="lobby__actions">
        <p className="lobby__status" role={status}>
          {anfitriao ? 'Tudo pronto!' : 'Esperando Visitante começar.'}
        </p>
        {anfitriao && (
          <div className="lobby__buttons">
            <button
              type="button"
              className="button lobby__start"
              onClick={() => dispatch({ type: 'comecar' })}
            >
              Começar partida
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const Regra = ({ nome, valor }: { nome: string; valor: string | number }) => (
  <div>
    <dt>{nome}</dt>
    <dd>{valor}</dd>
  </div>
);

function EscolhaDoJogo() {
  return (
    <div className="game-picker" role="radiogroup" aria-label="Jogo">
      <label className="game-option">
        <input type="radio" name="gf-jogo" defaultChecked aria-label="Rabisco" />
        <span>
          <strong>Rabisco</strong>
          Um desenha no celular, os outros tentam adivinhar a palavra.
        </span>
      </label>
      <label className="game-option">
        <input type="radio" name="gf-jogo" disabled aria-label="Stop" />
        <span>
          <strong>Stop</strong>
          Uma letra, várias categorias. Preencha tudo, grite STOP e conteste as respostas dos
          outros.
        </span>
      </label>
      <p className="hint">Neste protótipo, só o Rabisco individual está jogável.</p>
    </div>
  );
}

function FormularioDeRegras({
  regras,
  onMudar,
}: {
  regras: Regras;
  onMudar(regras: Partial<Regras>): void;
}) {
  return (
    <div className="settings">
      <Opcoes legenda="Modo" opcoes={MODOS} valor="individual" onMudar={() => undefined} />
      <p className="hint">Um desenha e todos os outros tentam adivinhar.</p>
      <Opcoes
        legenda="Tema das palavras"
        opcoes={OPCOES_DE_TEMA}
        valor={regras.tema}
        onMudar={(tema) => onMudar({ tema })}
      />
      <Opcoes
        legenda="Rodadas"
        opcoes={RODADAS}
        valor={regras.rodadas}
        onMudar={(rodadas) => onMudar({ rodadas })}
      />
      <Opcoes
        legenda="Tempo para desenhar"
        opcoes={TEMPOS}
        valor={regras.segundos}
        onMudar={(segundos) => onMudar({ segundos })}
      />
    </div>
  );
}
