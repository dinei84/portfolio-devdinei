import {
  createContext,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { CODIGO_DA_SALA, ENDERECO } from './fixtures';

/** De quem é a tela. A segunda (o celular) não repete os avisos para leitores de tela. */
export const Aparelho = createContext({ eu: '', mudo: false });
export const useAparelho = () => useContext(Aparelho);

/** Região de status, calada no segundo aparelho. */
export function useStatus() {
  return useAparelho().mudo ? undefined : 'status';
}

// ---------- Ícones do projeto ----------

const icone = (d: string) =>
  function Icone() {
    return (
      <svg
        className="icon"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    );
  };

export const DesfazerIcon = icone(
  'M8.5 4.5 4 9.2l4.8 4.3M4.5 9.2C11 8 19.5 8.6 19.7 14.5c.1 3-2.6 5-6.7 5',
);
export const LixeiraIcon = icone(
  'M4 6.7c5-.6 11-.6 16 0M9 6V3.8h6V6M6 7l1 13.2h10L18 7M10 11l.3 5.5M14 11l-.3 5.5',
);
export const BorrachaIcon = icone('m4 14.5 9.5-10 6.5 6-8.5 9H8.5zM8.5 9.8l6.5 6M11.5 19.5H20');
export const TrofeuIcon = icone(
  'M7.5 4h9c.3 6-1 10-4.5 10S7.2 10 7.5 4ZM7.5 5.5H4c0 3.5 1.5 5 4 5M16.5 5.5H20c0 3.5-1.5 5-4 5M12 14v4M8 20h8',
);
export const EnviarIcon = icone(
  'M4 12.3c5-.5 10-.5 15.5-.3M13.5 5.5c2 2.5 4 4.5 6.3 6.4-2.3 2-4.3 4.2-6 6.6',
);
const CopiarIcon = icone('M9 8.5h10.5V20H9zM15 8V4H4.5v11.5H8.5');
const ConvidarIcon = icone(
  'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5v2.5M20 14v3M14 20h3M20 20v.1',
);
export const AjudaIcon = icone(
  'M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18ZM9.3 9.6c.2-3.6 5.6-3.4 5.4-.2-.1 2-2.7 2.1-2.7 4.3M12 17v.1',
);

// ---------- Botões, opções e janelas ----------

const CONFIRMA_MS = 3000;

/** Ação sem volta: o primeiro toque pergunta, o segundo confirma. */
export function BotaoConfirmar({
  className,
  children,
  pergunta,
  rotulo,
  onConfirmar,
}: {
  className: string;
  children: ReactNode;
  pergunta: string;
  rotulo?: string;
  onConfirmar(): void;
}) {
  const [perguntando, setPerguntando] = useState(false);
  useEffect(() => {
    if (!perguntando) return;
    const espera = setTimeout(() => setPerguntando(false), CONFIRMA_MS);
    return () => clearTimeout(espera);
  }, [perguntando]);
  return (
    <button
      type="button"
      className={`${className} ${perguntando ? 'is-asking' : ''}`}
      aria-label={perguntando ? pergunta : rotulo}
      title={rotulo}
      onClick={() => {
        setPerguntando(!perguntando);
        if (perguntando) onConfirmar();
      }}
    >
      {perguntando ? pergunta : children}
    </button>
  );
}

interface OpcoesProps<T> {
  legenda: string;
  opcoes: readonly { valor: T; rotulo: string; fora?: boolean }[];
  valor: T;
  onMudar(valor: T): void;
}

export function Opcoes<T extends string | number>({
  legenda,
  opcoes,
  valor,
  onMudar,
}: OpcoesProps<T>) {
  const nome = useId();
  return (
    <fieldset className={`choice ${opcoes.length === 4 ? 'choice--pairs' : ''}`}>
      <legend>{legenda}</legend>
      <div className="choice__options">
        {opcoes.map((opcao) => (
          <label key={opcao.valor}>
            <input
              type="radio"
              name={nome}
              checked={opcao.valor === valor}
              disabled={opcao.fora}
              onChange={() => onMudar(opcao.valor)}
            />
            <span>{opcao.rotulo}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Folha de caderno por cima da tela. O resto do aparelho fica inerte (ver `Tela`). */
export function Janela({
  titulo,
  onFechar,
  children,
}: {
  titulo: string;
  onFechar(): void;
  children: ReactNode;
}) {
  const janela = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const antes = document.activeElement;
    janela.current?.focus({ preventScroll: true });
    return () => {
      // O fundo só deixa de ser inerte depois deste commit.
      if (antes instanceof HTMLElement) setTimeout(() => antes.focus({ preventScroll: true }));
    };
  }, []);
  return (
    <div
      className="backdrop"
      onClick={(event) => event.target === event.currentTarget && onFechar()}
      onKeyDown={(event) => event.key === 'Escape' && onFechar()}
    >
      <div
        ref={janela}
        className="sheet dialog"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
      >
        <div className="dialog__body">
          <header className="dialog__header">
            <h3>{titulo}</h3>
            <button type="button" className="button button--quiet button--small" onClick={onFechar}>
              Fechar
            </button>
          </header>
          {children}
        </div>
      </div>
    </div>
  );
}

// ---------- Convite ----------

const LADO = 25;

/** Parece um QR code, mas os módulos seguem uma conta qualquer: nenhum leitor o aceita. */
const MODULOS = (() => {
  let caminho = '';
  for (let y = 0; y < LADO; y++) {
    for (let x = 0; x < LADO; x++) {
      const [cx, cy] = [x > 16 ? LADO - 1 - x : x, y > 16 ? LADO - 1 - y : y];
      const canto = cx < 8 && cy < 8 && !(x > 16 && y > 16);
      const anel = Math.max(Math.abs(cx - 3), Math.abs(cy - 3));
      const cheio = canto ? anel === 3 || anel <= 1 : (x * 7 + y * 13 + ((x * y) % 11) * 3) % 5 < 2;
      if (cheio) caminho += `M${x + 2} ${y + 2}h1v1h-1z`;
    }
  }
  return caminho;
})();

export function Convite({ titulo: Titulo = 'h2' }: { titulo?: 'h2' | 'h4' }) {
  const [avisado, setAvisado] = useState(false);
  useEffect(() => {
    if (!avisado) return;
    const espera = setTimeout(() => setAvisado(false), 2500);
    return () => clearTimeout(espera);
  }, [avisado]);
  return (
    <section className="lobby__invite" aria-label="Convite">
      <div className="lobby__code">
        <Titulo className="lobby__room">
          Sala <strong>{CODIGO_DA_SALA}</strong>
        </Titulo>
        <p className="lobby__url">
          {ENDERECO}
          <wbr />
          /sala/{CODIGO_DA_SALA}
        </p>
        <button
          type="button"
          className="button button--quiet button--small"
          onClick={() => setAvisado(true)}
        >
          <CopiarIcon />
          <span aria-live="polite">{avisado ? 'Link fictício' : 'Copiar link'}</span>
        </button>
      </div>
      <figure className="lobby__qr">
        <svg viewBox={`0 0 ${LADO + 4} ${LADO + 4}`} role="img" aria-label="QR code ilustrativo">
          <rect width={LADO + 4} height={LADO + 4} fill="#fff" />
          <path d={MODULOS} fill="#232a45" shapeRendering="crispEdges" />
          <rect x="4.5" y="11.4" width="20" height="6.2" rx="1.4" fill="#c93224" />
          <text x="14.5" y="15.9" textAnchor="middle" fontSize="4" fontWeight="700" fill="#fff">
            exemplo
          </text>
        </svg>
        <figcaption>No jogo real, a câmera do celular abre a sala</figcaption>
      </figure>
    </section>
  );
}

/** O convite a um toque, no meio de qualquer jogo. */
export function BotaoConvidar({ texto, onAbrir }: { texto?: string; onAbrir(): void }) {
  return (
    <button
      type="button"
      className={`button button--quiet ${texto ? '' : 'button--icon'}`}
      onClick={onAbrir}
      aria-label={texto ? undefined : 'Convidar para a sala'}
    >
      <ConvidarIcon />
      {texto}
    </button>
  );
}
