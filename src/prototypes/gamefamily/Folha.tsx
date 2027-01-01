import { useEffect, useRef, type RefObject } from 'react';
import { TELA, type Ferramenta, type Prancheta } from './drawing';

interface Props {
  prancheta: Prancheta;
  /** Presente só para quem desenha. */
  ferramenta?: Ferramenta;
  rotulo: string;
}

/** A folha de papel. O React só monta as telas; quem desenha é a prancheta. */
export function Folha({ prancheta, ferramenta, rotulo }: Props) {
  const base = useRef<HTMLCanvasElement>(null);
  const ponta = useRef<HTMLCanvasElement>(null);
  const papel = ferramenta ? 'autor' : 'plateia';

  useEffect(
    () =>
      base.current && ponta.current
        ? prancheta.conectar(base.current, ponta.current, papel)
        : undefined,
    [prancheta, papel],
  );
  useEntrada(ponta, prancheta, ferramenta);

  return (
    <div className="board-area">
      <div className={`board ${ferramenta ? 'board--drawing' : ''}`}>
        <canvas ref={base} role="img" aria-label={rotulo} />
        <canvas ref={ponta} aria-hidden="true" />
      </div>
    </div>
  );
}

const limitar = (valor: number) => Math.min(TELA, Math.max(0, Math.round(valor)));

/** Traduz dedo, caneta ou mouse em traços. Só o primeiro ponteiro desenha; os demais são ignorados. */
function useEntrada(
  alvo: RefObject<HTMLCanvasElement | null>,
  prancheta: Prancheta,
  ferramenta: Ferramenta | undefined,
): void {
  const atual = useRef(ferramenta);
  useEffect(() => {
    atual.current = ferramenta;
  }, [ferramenta]);
  const ativa = ferramenta !== undefined;

  useEffect(() => {
    const canvas = alvo.current;
    if (!canvas || !ativa) return;
    let ponteiro: number | null = null;

    const naTela = (event: PointerEvent, rect: DOMRect) => ({
      x: limitar(((event.clientX - rect.left) / rect.width) * TELA),
      y: limitar(((event.clientY - rect.top) / rect.height) * TELA),
    });
    const desce = (event: PointerEvent) => {
      if (ponteiro !== null || event.button !== 0 || !atual.current) return;
      event.preventDefault();
      ponteiro = event.pointerId;
      canvas.setPointerCapture?.(event.pointerId);
      const { x, y } = naTela(event, canvas.getBoundingClientRect());
      prancheta.comecarTraco(atual.current, x, y);
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== ponteiro) return;
      const rect = canvas.getBoundingClientRect();
      const eventos = event.getCoalescedEvents?.() ?? [];
      prancheta.continuarTraco(
        (eventos.length > 0 ? eventos : [event]).map((parte) => naTela(parte, rect)),
      );
    };
    const sobe = (event: PointerEvent) => {
      if (event.pointerId !== ponteiro) return;
      ponteiro = null;
      prancheta.terminarTraco();
    };
    // iOS antigo rola a página mesmo com touch-action: none. Vale só dentro da folha.
    const segurar = (event: Event) => event.preventDefault();

    canvas.addEventListener('pointerdown', desce);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', sobe);
    canvas.addEventListener('pointercancel', sobe);
    canvas.addEventListener('lostpointercapture', sobe);
    canvas.addEventListener('touchmove', segurar, { passive: false });
    return () => {
      canvas.removeEventListener('pointerdown', desce);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', sobe);
      canvas.removeEventListener('pointercancel', sobe);
      canvas.removeEventListener('lostpointercapture', sobe);
      canvas.removeEventListener('touchmove', segurar);
      prancheta.terminarTraco();
    };
  }, [alvo, prancheta, ativa]);
}
