import { useEffect, useReducer, useRef, useState } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { criarEstadoInicial, criarReducer, type Acao, type Estado } from './domain';
import { Prancheta } from './drawing';
import { DESENHOS } from './drawings';
import { ACERVO, DONA_DO_CELULAR, JOGADORES, VISITANTE } from './fixtures';
import './gamefamily.css';
import { Rabisco } from './Rabisco';
import { Sala } from './Sala';
import { Aparelho } from './ui';

const reducer = criarReducer(ACERVO);
const TIQUE_MS = 200;
/** Com a aba em segundo plano o navegador espaça os tiques: a partida quase para, em vez de pular. */
const TIQUE_MAXIMO_MS = 1000;

export function GamefamilyPrototype(props: PrototypeNoticeProps) {
  const [estado, dispatch] = useReducer(reducer, JOGADORES, criarEstadoInicial);
  const [prancheta] = useState(() => new Prancheta(() => dispatch({ type: 'primeiroTraco' })));
  const app = useRef<HTMLDivElement>(null);
  const { fase, vez, desenhista, palavra } = estado;
  const emPartida = fase !== 'sala' && fase !== 'fim';

  useEffect(() => () => prancheta.desligar(), [prancheta]);

  // O único relógio da partida: some na sala, no pódio, ao reiniciar e ao sair da página.
  useEffect(() => {
    if (!emPartida) return;
    let antes = performance.now();
    const relogio = setInterval(() => {
      const agora = performance.now();
      const ms = Math.min(TIQUE_MAXIMO_MS, agora - antes);
      antes = agora;
      dispatch({ type: 'tempo', ms, tinta: prancheta.tinta() });
    }, TIQUE_MS);
    return () => clearInterval(relogio);
  }, [emPartida, prancheta]);

  // Vez nova, folha em branco. A prancheta desenha sozinha quando a vez é de um parente.
  useEffect(() => prancheta.novaFolha(), [prancheta, vez, emPartida]);
  useEffect(() => {
    if (fase !== 'desenho' || desenhista === VISITANTE || !palavra) return;
    prancheta.reproduzir(DESENHOS[palavra.texto] ?? []);
    return () => prancheta.pararGravado();
  }, [prancheta, fase, desenhista, palavra]);

  // A troca de tela some com o botão tocado: devolve o foco e traz o topo do jogo para a vista.
  const faseAnterior = useRef(fase);
  useEffect(() => {
    if (faseAnterior.current === fase) return;
    faseAnterior.current = fase;
    const raiz = app.current;
    if (!raiz) return;
    if (document.activeElement === document.body) {
      raiz.querySelector<HTMLElement>('.gf-tela')?.focus({ preventScroll: true });
    }
    if (raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView?.({ block: 'start' });
  }, [fase]);

  return (
    <PrototypeShell {...props} onReset={() => dispatch({ type: 'reset' })}>
      <div ref={app} className="app-gamefamily" data-fase={fase}>
        <section className="gf-tela gf-tela--anfitriao" aria-label="Sua tela" tabIndex={-1}>
          <Aparelho value={{ eu: VISITANTE, mudo: false }}>
            <Tela estado={estado} dispatch={dispatch} prancheta={prancheta} />
          </Aparelho>
        </section>
        <aside className="gf-lado" aria-label="Sobre a simulação">
          <div className="gf-celular">
            <p className="gf-celular__dona">Celular da Bia, ao mesmo tempo</p>
            <section className="gf-tela gf-tela--celular" aria-label="Celular da Bia">
              <Aparelho value={{ eu: DONA_DO_CELULAR, mudo: true }}>
                <Tela estado={estado} dispatch={dispatch} prancheta={prancheta} />
              </Aparelho>
            </section>
          </div>
          <div className="gf-nota">
            <p>A família é simulada: os palpites seguem um roteiro.</p>
            <InfoTip
              nome="Tempo real"
              texto="No jogo real, cada traço viaja por WebSocket em lotes de 33 ms, e todos os aparelhos o exibem no mesmo instante do relógio do servidor."
            />
          </div>
        </aside>
      </div>
    </PrototypeShell>
  );
}

function Tela(props: { estado: Estado; dispatch(acao: Acao): void; prancheta: Prancheta }) {
  return props.estado.fase === 'sala' ? <Sala {...props} /> : <Rabisco {...props} />;
}
