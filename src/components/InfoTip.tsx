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
const FOLGA_TOQUE = 10; // o dedo treme um pouco: até 10 px é sempre toque (veja aoClicar)

/** Texto longo demais derruba o teste e o build (CA-16). */
function validarTexto(texto: string): void {
  if (texto.length > LIMITE_TEXTO) {
    throw new RangeError(`InfoTip: texto com ${texto.length} caracteres (limite ${LIMITE_TEXTO})`);
  }
}

/** O Chrome trata o clique na barra de rolagem da página como clique em <html>, fora do conteúdo. */
function naBarraDeRolagem(event: PointerEvent): boolean {
  const pagina = document.documentElement;
  return (
    event.target === pagina &&
    (event.clientX >= pagina.clientWidth || event.clientY >= pagina.clientHeight)
  );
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
      const foco = document.activeElement;
      if (!foco || foco === document.body || raiz.contains(foco)) {
        botao.focus({ preventScroll: true });
      }
      setAberto(false);
    };

    const fecharPorFora = (alvo: Element) => {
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

    // Mouse fecha ao apertar no conteúdo. Dedo e caneta fecham só ao levantar sem arrastar: rolar a página
    // não fecha o painel (design-T20, seção 3). Não usa `click` porque o Safari do iPhone pode
    // não enviá-lo em áreas sem controle.
    let toque: { id: number; x: number; y: number; alvo: Element } | null = null;
    const aoApontar = (event: PointerEvent) => {
      toque = null; // um arraste anterior não conta para este toque
      const alvo = event.target;
      if (!(alvo instanceof Element) || raiz.contains(alvo)) return;
      if (naBarraDeRolagem(event)) return; // rolar não fecha
      if (event.pointerType === 'touch' || event.pointerType === 'pen') {
        // Segundo dedo na tela é gesto (como a pinça de zoom), não toque.
        toque = event.isPrimary
          ? { id: event.pointerId, x: event.clientX, y: event.clientY, alvo }
          : null;
      } else {
        fecharPorFora(alvo);
      }
    };
    const aoSoltar = (event: PointerEvent) => {
      if (!toque || event.pointerId !== toque.id) return;
      const { x, y, alvo } = toque;
      if (Math.hypot(event.clientX - x, event.clientY - y) > FOLGA_TOQUE) return;
      toque = null;
      fecharPorFora(alvo);
    };
    // Entre a folga daqui e a do navegador (cerca de 15 px no Chrome), ele ainda trata como toque:
    // tira o foco do texto e manda o `click`. Então fecha também. Arraste não gera `click`, e o do
    // teclado vem com `detail` 0.
    const aoClicar = (event: MouseEvent) => {
      if (!toque || event.detail === 0) return;
      const { alvo } = toque;
      toque = null;
      fecharPorFora(alvo);
    };
    // O navegador assumiu o gesto (rolagem ou zoom): não foi um toque.
    const aoCancelar = () => {
      toque = null;
    };

    const aoAbrirOutro = (event: Event) => {
      if ((event as CustomEvent<string>).detail !== id) setAberto(false);
    };

    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('pointerdown', aoApontar);
    document.addEventListener('pointerup', aoSoltar);
    document.addEventListener('pointercancel', aoCancelar);
    document.addEventListener('click', aoClicar);
    document.addEventListener(EVENTO_ABRIU, aoAbrirOutro);
    window.addEventListener('scroll', reposicionar, true); // captura: pega também áreas internas
    window.addEventListener('resize', reposicionar);
    return () => {
      cancelAnimationFrame(quadro);
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('pointerdown', aoApontar);
      document.removeEventListener('pointerup', aoSoltar);
      document.removeEventListener('pointercancel', aoCancelar);
      document.removeEventListener('click', aoClicar);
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
