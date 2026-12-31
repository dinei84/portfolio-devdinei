import { useId, useState, type ReactNode } from 'react';
import { PrototypeNotice, type PrototypeNoticeProps } from '../components/PrototypeNotice';

/** `aviso` e `contatoHref` são obrigatórios: todo vislumbre mostra o aviso (CA-18). */
interface PrototypeShellProps extends PrototypeNoticeProps {
  /** Chamada pelo botão "Reiniciar" (dispara a ação `reset` do domínio). */
  onReset: () => void;
  /** Complemento da legenda, ex.: "projeto em construção" (CA-06, T-13). */
  captionExtra?: string;
  children: ReactNode;
}

/** Estilo do botão "Reiniciar": secundário, 40 px (igual ao Button.astro). */
const RESET_BUTTON_CLASS =
  'inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-control border border-border-strong bg-transparent px-4 py-1.5 text-sm/[1.2] font-semibold text-text no-underline transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px hover:border-text hover:bg-surface-2 hover:text-text [&_svg]:size-[1.125rem] [&_svg]:flex-none';

/**
 * Moldura de protótipo (RF3, design 5.6): legenda fixa, botão "Reiniciar",
 * aviso do protótipo (T-20) e corpo. Componente React puro: o estado do protótipo fica no filho, que
 * recebe o reset por `onReset`. O corpo não tem espaçamento nem cor: cada protótipo traz o visual
 * do projeto real, no próprio CSS.
 */
export function PrototypeShell({
  onReset,
  captionExtra,
  aviso,
  contatoHref,
  children,
}: PrototypeShellProps) {
  const captionId = useId();
  const [status, setStatus] = useState('');

  const handleReset = () => {
    onReset();
    setStatus('Protótipo reiniciado');
  };

  return (
    <section
      role="group"
      aria-labelledby={captionId}
      className="overflow-clip rounded-card border border-border-strong bg-surface"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 bg-surface-2 px-4 py-2">
        <p
          id={captionId}
          className="m-0 flex min-w-0 items-center gap-2 text-small font-semibold text-text"
        >
          <span aria-hidden="true" className="size-2 flex-none rounded-full bg-warning" />
          <span className="min-w-0">
            Protótipo experimental, dados fictícios
            {captionExtra ? ` · ${captionExtra}` : ''}
          </span>
        </p>
        <button type="button" onClick={handleReset} className={RESET_BUTTON_CLASS}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
          </svg>
          Reiniciar
        </button>
      </div>
      <PrototypeNotice aviso={aviso} contatoHref={contatoHref} />
      <div data-proto-app className="relative min-h-80 min-w-0">
        {children}
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>
    </section>
  );
}
