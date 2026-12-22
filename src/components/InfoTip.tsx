import { useId, useLayoutEffect, useRef, useState } from 'react';

interface InfoTipProps {
  /** Nome da funcionalidade, como na tabela da SPEC §5.1. O rótulo vira "Sobre: <nome>". */
  nome: string;
  /** 1 a 2 frases, até 200 caracteres. */
  texto: string;
}

export const LIMITE_TEXTO = 200;

/** Avisa os outros InfoTips que um abriu: só um painel fica aberto por vez. */
const EVENTO_ABRIU = 'infotip:open';
const FOCAVEL = 'a[href], button, input, select, textarea, [tabindex]:not([tabindex="-1"])';

const DISTANCIA = 8; // do ícone ao painel
const CALHA = 12; // do painel às bordas da tela

/** Texto longo demais derruba o teste e o build (CA-16). */
function validarTexto(texto: string): void {
  if (texto.length > LIMITE_TEXTO) {
    throw new RangeError(`InfoTip: texto com ${texto.length} caracteres (limite ${LIMITE_TEXTO})`);
  }
}

/** Abaixo do ícone; acima se não couber; se não couber em nenhum lado, rola por dentro. */
function posicionar(botao: HTMLElement, painel: HTMLElement): void {
  painel.style.maxHeight = '';
  painel.style.overflowY = '';

  const icone = botao.getBoundingClientRect();
  const larguraTela = document.documentElement.clientWidth;
  const alturaTela = window.innerHeight;
  const largura = painel.offsetWidth;
  let altura = painel.offsetHeight;

  const abaixo = alturaTela - icone.bottom - DISTANCIA - CALHA;
  const acima = icone.top - DISTANCIA - CALHA;
  const abreAbaixo = altura <= abaixo || (altura > acima && abaixo >= acima);
  const espaco = Math.max(0, abreAbaixo ? abaixo : acima);
  if (altura > espaco) {
    altura = espaco;
    painel.style.maxHeight = `${espaco}px`;
    painel.style.overflowY = 'auto';
  }

  const prender = (valor: number, maximo: number) => Math.max(CALHA, Math.min(valor, maximo));
  const left = icone.left + icone.width / 2 - largura / 2;
  const top = abreAbaixo ? icone.bottom + DISTANCIA : icone.top - DISTANCIA - altura;
  painel.style.left = `${prender(left, larguraTela - largura - CALHA)}px`;
  painel.style.top = `${prender(top, alturaTela - altura - CALHA)}px`;
}

/**
 * Ícone de informação dos vislumbres (SPEC §5.1, CA-16): botão "i" e painel de texto.
 * Não use dentro de botão, link ou bloco com transform/animação (veja styles/infotip.css).
 */
export function InfoTip({ nome, texto }: InfoTipProps) {
  validarTexto(texto);

  const id = useId();
  const [aberto, setAberto] = useState(false);
  const raizRef = useRef<HTMLSpanElement>(null);
  const botaoRef = useRef<HTMLButtonElement>(null);
  const painelRef = useRef<HTMLSpanElement>(null);

  const focarBotao = () => botaoRef.current?.focus({ preventScroll: true });

  // Enter, Espaço e toque chegam como `click` do botão nativo.
  const alternar = () => {
    if (aberto) focarBotao();
    setAberto(!aberto);
  };

  useLayoutEffect(() => {
    const raiz = raizRef.current;
    const botao = botaoRef.current;
    const painel = painelRef.current;
    if (!aberto || !raiz || !botao || !painel) return;

    posicionar(botao, painel);
    painel.focus({ preventScroll: true });
    document.dispatchEvent(new CustomEvent(EVENTO_ABRIU, { detail: id }));

    let quadro = 0;
    const reposicionar = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => posicionar(botao, painel));
    };

    const aoTeclar = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      // Se o foco já foi para outro controle, fecha sem tirá-lo de lá.
      if (raiz.contains(document.activeElement)) botao.focus({ preventScroll: true });
      setAberto(false);
    };

    const aoApontar = (event: PointerEvent) => {
      const alvo = event.target;
      if (!(alvo instanceof Element) || raiz.contains(alvo)) return;
      setAberto(false);
      if (alvo.closest(FOCAVEL)) return; // o foco fica no controle clicado
      const devolverFoco = () => {
        const foco = document.activeElement;
        if (!foco || foco === document.body || painel.contains(foco)) {
          botao.focus({ preventScroll: true });
        }
      };
      requestAnimationFrame(devolverFoco);
      // No toque, o navegador só emula o mousedown ao levantar o dedo e tira o foco de novo:
      // devolve também no `click` desse mesmo toque. O próximo toque cancela a espera.
      const espera = new AbortController();
      document.addEventListener('click', devolverFoco, { once: true, signal: espera.signal });
      document.addEventListener('pointerdown', () => espera.abort(), {
        once: true,
        signal: espera.signal,
      });
    };

    const aoAbrirOutro = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) setAberto(false);
    };

    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('pointerdown', aoApontar);
    document.addEventListener(EVENTO_ABRIU, aoAbrirOutro);
    window.addEventListener('scroll', reposicionar, true); // captura: pega também áreas internas
    window.addEventListener('resize', reposicionar);
    return () => {
      cancelAnimationFrame(quadro);
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('pointerdown', aoApontar);
      document.removeEventListener(EVENTO_ABRIU, aoAbrirOutro);
      window.removeEventListener('scroll', reposicionar, true);
      window.removeEventListener('resize', reposicionar);
    };
  }, [aberto, id]);

  return (
    <span ref={raizRef} className="infotip-root">
      <button
        ref={botaoRef}
        type="button"
        className="infotip"
        aria-label={`Sobre: ${nome}`}
        aria-expanded={aberto}
        aria-controls={`${id}-painel`}
        aria-describedby={aberto ? `${id}-texto` : undefined}
        onClick={alternar}
      >
        <span className="infotip__glyph" aria-hidden="true">
          i
        </span>
      </button>
      <span
        ref={painelRef}
        id={`${id}-painel`}
        className="infotip__panel"
        tabIndex={-1}
        hidden={!aberto}
      >
        <span id={`${id}-texto`} className="infotip__texto">
          {texto}
        </span>
      </span>
    </span>
  );
}
