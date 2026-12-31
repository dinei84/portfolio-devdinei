import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  type Dispatch,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { LivrariaAction, LivrariaState, StatusConsignacao, StatusStand } from './domain';
import { TRACOS } from './icones';

export interface TelaProps {
  state: LivrariaState;
  dispatch: Dispatch<LivrariaAction>;
}

export function Icone({ nome, tamanho = 18 }: { nome: keyof typeof TRACOS; tamanho?: number }) {
  return (
    <svg
      className="lm-icone"
      width={tamanho}
      height={tamanho}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TRACOS[nome]} />
    </svg>
  );
}

export const formatarData = (iso: string) => iso.split('-').reverse().join('/');
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

const SELO_STAND: Record<StatusStand, [string, string]> = {
  OPEN: ['Aberto', 'verde'],
  OPERATING: ['Em operação', 'azul'],
  CLOSED: ['Fechado', 'neutro'],
  SETTLED: ['Acertado', 'terracota'],
};
const SELO_CONSIGNACAO: Record<StatusConsignacao, [string, string]> = {
  OPEN: ['Aberta', 'azul'],
  OVERDUE: ['Vencida', 'vermelho'],
  CLOSED: ['Fechada', 'neutro'],
  CANCELLED: ['Cancelada', 'vermelho'],
};

const Selo = ([rotulo, cor]: [string, string]) => (
  <span className={`lm-selo lm-selo--${cor}`}>{rotulo}</span>
);
export const SeloStand = ({ status }: { status: StatusStand }) => Selo(SELO_STAND[status]);
export const SeloConsignacao = ({ status }: { status: StatusConsignacao }) =>
  Selo(SELO_CONSIGNACAO[status]);

/** Título da tela: recebe o foco quando o visitante muda de tela. */
export function Titulo({ children, sub }: { children: ReactNode; sub: string }) {
  return (
    <div>
      <h2 className="lm-titulo" tabIndex={-1} data-titulo-tela>
        {children}
      </h2>
      <p className="lm-sub">{sub}</p>
    </div>
  );
}

const FOCAVEIS =
  'button:not(:disabled), input:not(:disabled), select, textarea, [tabindex]:not([tabindex="-1"])';

interface DialogoProps {
  titulo: ReactNode;
  /** Nome acessível, quando o título visível tem ícone ou marcação. */
  rotulo: string;
  onFechar: () => void;
  children: ReactNode;
  rodape?: ReactNode;
  largura?: 'media' | 'larga' | 'tela';
}

/**
 * Janela dentro da moldura (nada é `position: fixed`). Em telas pequenas a moldura é mais alta que
 * a tela, então a janela abre na altura em que o visitante está.
 */
export function Dialogo({
  titulo,
  rotulo,
  onFechar,
  children,
  rodape,
  largura = 'media',
}: DialogoProps) {
  const caixa = useRef<HTMLDivElement>(null);
  const id = useId();

  useLayoutEffect(() => {
    const el = caixa.current;
    const raiz = el?.closest<HTMLElement>('.app-livraria');
    if (!el || !raiz) return;
    const posicionar = () => {
      const area = raiz.getBoundingClientRect();
      const topo = Math.max(0, 64 - area.top) + (largura === 'tela' ? 0 : 16);
      const fundo = Math.min(raiz.offsetHeight, window.innerHeight - area.top);
      const centro = largura === 'tela' ? topo : topo + (fundo - topo - el.offsetHeight) / 2;
      const limite = Math.max(0, raiz.offsetHeight - el.offsetHeight - 16);
      el.style.marginTop = `${Math.min(Math.max(topo, centro), Math.max(limite, 0))}px`;
    };
    posicionar();
    // O cabeçalho fixo do site (64 px) não pode cobrir o título da janela.
    if (el.getBoundingClientRect().top < 72 && window.innerWidth < 768) {
      el.scrollIntoView?.({ block: 'start' });
    }
    const observador = 'ResizeObserver' in window ? new ResizeObserver(posicionar) : null;
    observador?.observe(raiz);
    observador?.observe(el);
    return () => observador?.disconnect();
  }, [largura]);

  useEffect(() => {
    const anterior = document.activeElement;
    caixa.current?.focus({ preventScroll: true });
    return () => {
      if (anterior instanceof HTMLElement && anterior.isConnected) {
        anterior.focus({ preventScroll: true });
      }
    };
  }, []);

  const aoTeclar = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      onFechar();
      return;
    }
    if (event.key !== 'Tab' || !caixa.current) return;
    const lista = [...caixa.current.querySelectorAll<HTMLElement>(FOCAVEIS)];
    const [primeiro, ultimo] = [lista[0], lista.at(-1)];
    const atual = document.activeElement;
    if (event.shiftKey && (atual === primeiro || atual === caixa.current)) {
      event.preventDefault();
      ultimo?.focus();
    } else if (!event.shiftKey && atual === ultimo) {
      event.preventDefault();
      primeiro?.focus();
    }
  };

  return (
    <div className={`lm-veu lm-veu--${largura}`}>
      <div
        ref={caixa}
        className={`lm-dialogo lm-dialogo--${largura}`}
        role="dialog"
        aria-modal="true"
        aria-label={rotulo}
        tabIndex={-1}
        onKeyDown={aoTeclar}
      >
        <div className="lm-dialogo-topo">
          <h3 id={id}>{titulo}</h3>
          {largura === 'tela' ? (
            <button type="button" className="lm-botao" onClick={onFechar}>
              Fechar
            </button>
          ) : (
            <button type="button" className="lm-so-icone" aria-label="Fechar" onClick={onFechar}>
              <Icone nome="fechar" tamanho={20} />
            </button>
          )}
        </div>
        <div className="lm-dialogo-corpo">{children}</div>
        {rodape && <div className="lm-dialogo-pe">{rodape}</div>}
      </div>
    </div>
  );
}

export const Erro = ({ id, children }: { id?: string; children: ReactNode }) => (
  <p className="lm-erro" role="alert" id={id}>
    <Icone nome="alerta" tamanho={16} />
    <span>{children}</span>
  </p>
);
