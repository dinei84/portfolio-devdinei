import {
  useEffect,
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { CalcFrete, Calculadoras } from './Calculadora';
import { Carregamentos } from './Carregamentos';
import { Dashboard } from './Dashboard';
import { Dialogo } from './Dialogo';
import { criarEstado, reducer, type Estado, type Tela } from './domain';
import { DADOS_INICIAIS } from './fixtures';
import { FormCarregamento, FormFrete } from './Formularios';
import { Lista } from './Lista';
import { MENU } from './menu';
import './erp-fretes.css';

// No desktop o menu nasce aberto, no espaço que o sistema reserva para ele à esquerda.
const DESKTOP = '(min-width: 1100px)';
function assinar(avisar: () => void) {
  const consulta = window.matchMedia?.(DESKTOP);
  consulta?.addEventListener('change', avisar);
  return () => consulta?.removeEventListener('change', avisar);
}
const ehDesktop = () => window.matchMedia?.(DESKTOP).matches ?? true;

/** Item do menu que fica marcado em cada tela. */
function secao(tela: Tela): Tela['nome'] {
  if (tela.nome === 'dashboard') return 'dashboard';
  return tela.nome.startsWith('calc') ? 'calculadoras' : 'fretes';
}

function Conteudo(props: { estado: Estado; dispatch: Parameters<typeof Lista>[0]['dispatch'] }) {
  const { estado, dispatch } = props;
  const { tela } = estado;
  switch (tela.nome) {
    case 'dashboard':
      return <Dashboard dados={estado} />;
    case 'calculadoras':
      return <Calculadoras dispatch={dispatch} />;
    case 'calc-frete':
      return <CalcFrete dispatch={dispatch} />;
    case 'frete-form':
      return <FormFrete dados={estado} freteId={tela.freteId} dispatch={dispatch} />;
    case 'carregamento-form':
      return (
        <FormCarregamento
          dados={estado}
          freteId={tela.freteId}
          carregamentoId={tela.carregamentoId}
          dispatch={dispatch}
        />
      );
    case 'carregamentos': {
      const frete = estado.fretes.find((f) => f.id === tela.freteId);
      if (frete) return <Carregamentos dados={estado} frete={frete} dispatch={dispatch} />;
    }
  }
  return <Lista dados={estado} dispatch={dispatch} />;
}

export function ErpFretesPrototype(props: PrototypeNoticeProps) {
  const [estado, dispatch] = useReducer(reducer, DADOS_INICIAIS, (d) => criarEstado(d));
  const desktop = useSyncExternalStore(assinar, ehDesktop, () => true);
  const [escolha, setEscolha] = useState<boolean | null>(null);
  const aberto = escolha ?? desktop;

  const raiz = useRef<HTMLDivElement>(null);
  const principal = useRef<HTMLDivElement>(null);
  const botaoMenu = useRef<HTMLButtonElement>(null);
  const origem = useRef<Element | null>(null);
  const telaAnterior = useRef(estado.tela);
  const { tela, dialogo } = estado;

  const focarTitulo = () =>
    raiz.current?.querySelector<HTMLElement>('[data-titulo]')?.focus({ preventScroll: true });

  // Troca de tela: volta ao topo e leva o foco ao título, como em uma página nova.
  useEffect(() => {
    if (telaAnterior.current === tela) return;
    telaAnterior.current = tela;
    if (principal.current) principal.current.scrollTop = 0;
    if (raiz.current && raiz.current.getBoundingClientRect().top < 0) {
      raiz.current.scrollIntoView?.({ block: 'start' });
    }
    if (!dialogo) focarTitulo();
  }, [tela, dialogo]);

  // Ao fechar um diálogo, devolve o foco a quem o abriu.
  const temDialogo = dialogo !== null;
  useLayoutEffect(() => {
    if (!temDialogo) return;
    return () => {
      const alvo = origem.current;
      if (alvo instanceof HTMLElement && alvo.isConnected && alvo !== document.body) {
        alvo.focus({ preventScroll: true });
      } else {
        focarTitulo();
      }
    };
  }, [temDialogo]);

  return (
    <PrototypeShell
      {...props}
      onReset={() => {
        setEscolha(null);
        dispatch({ type: 'reset', inicial: DADOS_INICIAIS });
      }}
    >
      <div
        ref={raiz}
        className="app-erp"
        data-menu={escolha === null ? 'auto' : escolha ? 'aberto' : 'fechado'}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && aberto && !desktop && !dialogo) {
            setEscolha(false);
            botaoMenu.current?.focus();
          }
        }}
      >
        <div
          className="erp-corpo"
          inert={temDialogo}
          onFocus={(e) => {
            origem.current = e.target;
          }}
        >
          <button
            ref={botaoMenu}
            type="button"
            className="erp-menu-botao"
            aria-expanded={aberto}
            aria-controls="erp-menu"
            onClick={() => setEscolha(!aberto)}
          >
            MENU
          </button>
          <nav id="erp-menu" className="erp-menu" aria-label="Menu do sistema">
            <ul>
              {MENU.map(({ rotulo, icone, tela: destino }) => (
                <li key={rotulo}>
                  <button
                    type="button"
                    disabled={!destino}
                    aria-current={destino?.nome === secao(tela) ? 'page' : undefined}
                    onClick={() => {
                      if (!destino) return;
                      if (!desktop) setEscolha(false);
                      dispatch({ type: 'ir', tela: destino });
                    }}
                  >
                    <svg viewBox="0 -960 960 960" aria-hidden="true" fill="currentColor">
                      <path d={icone} />
                    </svg>
                    {rotulo}
                  </button>
                </li>
              ))}
            </ul>
            <p>Os itens em cinza existem no sistema, mas não neste protótipo.</p>
          </nav>
          <div className="erp-veu" onClick={() => setEscolha(false)} />
          <div ref={principal} className="erp-principal">
            <Conteudo
              key={`${estado.versao}-${JSON.stringify(tela)}`}
              estado={estado}
              dispatch={dispatch}
            />
          </div>
        </div>
        {dialogo && <Dialogo dialogo={dialogo} dados={estado} dispatch={dispatch} />}
      </div>
    </PrototypeShell>
  );
}
