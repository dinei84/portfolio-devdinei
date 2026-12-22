import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { InfoTip, LIMITE_TEXTO } from '../InfoTip';

const TEXTO = 'Reordenar um pedido muda só a posição dele na fila.';

const botao = (nome = 'Fila') => screen.getByRole('button', { name: `Sobre: ${nome}` });
const painel = (nome = 'Fila') =>
  document.getElementById(botao(nome).getAttribute('aria-controls') ?? '') as HTMLElement;
const proximoQuadro = () => act(() => new Promise((r) => requestAnimationFrame(() => r(null))));

/** Clique completo: o jsdom não gera `pointerdown` nem foco a partir de `click`. */
function clicar(el: HTMLElement, { focavel = true } = {}) {
  fireEvent.pointerDown(el);
  if (focavel) act(() => el.focus());
  else act(() => (document.activeElement as HTMLElement | null)?.blur());
  fireEvent.click(el);
}

describe('InfoTip (CA-16)', () => {
  it('fechado: botão nativo "Sobre: <nome>", na ordem normal de Tab, sem descrição', () => {
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    expect(botao().tagName).toBe('BUTTON');
    expect(botao()).toHaveAttribute('type', 'button');
    expect(botao().tabIndex).toBe(0);
    expect(botao()).toHaveAttribute('aria-expanded', 'false');
    expect(botao()).not.toHaveAttribute('aria-describedby');
    expect(painel()).not.toBeVisible();
    expect(painel().tabIndex).toBe(-1);
  });

  it('aberto: aria-expanded, texto ligado por aria-describedby e foco no texto', () => {
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    clicar(botao());
    expect(botao()).toHaveAttribute('aria-expanded', 'true');
    expect(botao()).toHaveAccessibleDescription(TEXTO);
    expect(painel()).toBeVisible();
    expect(painel()).toHaveTextContent(TEXTO);
    expect(painel()).toHaveFocus();
  });

  it('hover não abre', () => {
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    fireEvent.pointerOver(botao());
    fireEvent.mouseOver(botao());
    expect(botao()).toHaveAttribute('aria-expanded', 'false');
  });

  it('o próprio botão fecha e fica com o foco', () => {
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    clicar(botao());
    // O Safari não foca o botão ao clicar: o foco precisa voltar mesmo assim.
    clicar(botao(), { focavel: false });
    expect(botao()).toHaveAttribute('aria-expanded', 'false');
    expect(botao()).not.toHaveAttribute('aria-describedby');
    expect(botao()).toHaveFocus();
  });

  it('Esc fecha e devolve o foco ao ícone', () => {
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    clicar(botao());
    fireEvent.keyDown(painel(), { key: 'Escape' });
    expect(painel()).not.toBeVisible();
    expect(botao()).toHaveFocus();
  });

  it('Esc com o foco em outro controle fecha sem tirar o foco dele', () => {
    render(
      <>
        <InfoTip nome="Fila" texto={TEXTO} />
        <button type="button">Outro</button>
      </>,
    );
    clicar(botao());
    const outro = screen.getByRole('button', { name: 'Outro' });
    act(() => outro.focus());
    expect(painel()).toBeVisible();
    fireEvent.keyDown(outro, { key: 'Escape' });
    expect(painel()).not.toBeVisible();
    expect(outro).toHaveFocus();
  });

  it('clique fora fecha e devolve o foco ao ícone; clique no texto não fecha', async () => {
    render(
      <>
        <InfoTip nome="Fila" texto={TEXTO} />
        <p>área vazia</p>
      </>,
    );
    clicar(botao());
    fireEvent.pointerDown(screen.getByText(TEXTO));
    expect(painel()).toBeVisible();
    clicar(screen.getByText('área vazia'), { focavel: false });
    await proximoQuadro();
    expect(painel()).not.toBeVisible();
    expect(botao()).toHaveFocus();
  });

  it('mouse na barra de rolagem não fecha; na área vazia da página, fecha', () => {
    const pagina = document.documentElement;
    const largura = vi.spyOn(pagina, 'clientWidth', 'get').mockReturnValue(1425);
    const altura = vi.spyOn(pagina, 'clientHeight', 'get').mockReturnValue(885);
    render(<InfoTip nome="Fila" texto={TEXTO} />);
    clicar(botao());
    const mouse = { pointerType: 'mouse', clientX: 700, clientY: 400 };
    fireEvent.pointerDown(pagina, { ...mouse, clientX: 1430 }); // barra vertical
    fireEvent.pointerDown(pagina, { ...mouse, clientY: 890 }); // barra horizontal
    expect(painel()).toBeVisible();
    expect(painel()).toHaveFocus();
    fireEvent.pointerDown(pagina, mouse);
    expect(painel()).not.toBeVisible();
    largura.mockRestore();
    altura.mockRestore();
  });

  describe('no toque', () => {
    const dedo = {
      pointerType: 'touch',
      pointerId: 7,
      isPrimary: true,
      clientX: 100,
      clientY: 300,
    };
    const tirarFoco = () => act(() => (document.activeElement as HTMLElement | null)?.blur());
    const abrirComArea = () => {
      render(
        <>
          <InfoTip nome="Fila" texto={TEXTO} />
          <p>área vazia</p>
        </>,
      );
      clicar(botao());
      return screen.getByText('área vazia');
    };

    it('fora fecha só ao levantar o dedo; o foco volta mesmo com o mousedown emulado', async () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      expect(painel()).toBeVisible();
      fireEvent.pointerUp(area, { ...dedo, clientX: 104, clientY: 305 }); // dedo tremeu
      expect(painel()).not.toBeVisible();
      await proximoQuadro();
      tirarFoco(); // o navegador faz isto no mousedown emulado, depois do pointerup
      fireEvent.click(area);
      expect(botao()).toHaveFocus();

      // O toque seguinte, com o painel já fechado, não puxa o foco.
      fireEvent.pointerDown(area, dedo);
      tirarFoco();
      fireEvent.click(area);
      await proximoQuadro();
      expect(document.body).toHaveFocus();
    });

    it('arrastar para rolar (pointercancel) não fecha nem tira o foco do texto', async () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      fireEvent.pointerCancel(area, dedo);
      fireEvent.pointerUp(area, dedo);
      await proximoQuadro();
      expect(painel()).toBeVisible();
      expect(painel()).toHaveFocus();
    });

    it('arrastar sem rolar não fecha', () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      fireEvent.pointerUp(area, { ...dedo, clientX: 140 });
      expect(painel()).toBeVisible();
    });

    it.each([11, 14])(
      'tremor de %i px, que o navegador ainda trata como toque, fecha e devolve o foco',
      async (tremor) => {
        const area = abrirComArea();
        fireEvent.pointerDown(area, dedo);
        fireEvent.pointerUp(area, { ...dedo, clientX: dedo.clientX + tremor });
        expect(painel()).toBeVisible(); // ainda pode ser arraste
        tirarFoco(); // mousedown emulado
        fireEvent.click(area, { detail: 1 });
        expect(painel()).not.toBeVisible();
        await proximoQuadro();
        expect(botao()).toHaveFocus();
      },
    );

    it('tremor sobre outro controle fecha e mantém o foco nele', async () => {
      render(
        <>
          <InfoTip nome="Fila" texto={TEXTO} />
          <button type="button">Outro</button>
        </>,
      );
      clicar(botao());
      const outro = screen.getByRole('button', { name: 'Outro' });
      fireEvent.pointerDown(outro, dedo);
      fireEvent.pointerUp(outro, { ...dedo, clientX: 112 });
      act(() => outro.focus());
      fireEvent.click(outro, { detail: 1 });
      await proximoQuadro();
      expect(painel()).not.toBeVisible();
      expect(outro).toHaveFocus();
    });

    it('depois de um arraste, tocar no texto do painel não o fecha', () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      fireEvent.pointerUp(area, { ...dedo, clientX: 140 });
      fireEvent.pointerDown(painel(), dedo);
      fireEvent.pointerUp(painel(), dedo);
      fireEvent.click(painel(), { detail: 1 });
      expect(painel()).toBeVisible();
    });

    it('o clique do teclado depois de um arraste não fecha', () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      fireEvent.pointerUp(area, { ...dedo, clientX: 140 });
      fireEvent.click(area, { detail: 0 });
      expect(painel()).toBeVisible();
    });

    it('Esc devolve o foco ao ícone mesmo se o foco caiu no body', () => {
      abrirComArea();
      tirarFoco();
      expect(document.body).toHaveFocus();
      fireEvent.keyDown(document.body, { key: 'Escape' });
      expect(painel()).not.toBeVisible();
      expect(botao()).toHaveFocus();
    });

    it('gesto com dois dedos não fecha', () => {
      const area = abrirComArea();
      fireEvent.pointerDown(area, dedo);
      fireEvent.pointerDown(area, { ...dedo, pointerId: 8, isPrimary: false });
      fireEvent.pointerUp(area, { ...dedo, pointerId: 8, isPrimary: false });
      fireEvent.pointerUp(area, dedo);
      expect(painel()).toBeVisible();
    });
  });

  it('clique em outro controle fecha e mantém o foco nele', async () => {
    render(
      <>
        <InfoTip nome="Fila" texto={TEXTO} />
        <button type="button">Outro</button>
      </>,
    );
    clicar(botao());
    const outro = screen.getByRole('button', { name: 'Outro' });
    clicar(outro);
    await proximoQuadro();
    expect(painel()).not.toBeVisible();
    expect(outro).toHaveFocus();
  });

  it('só um painel fica aberto; o foco vai para o novo', () => {
    render(
      <>
        <InfoTip nome="Fila" texto={TEXTO} />
        <InfoTip nome="Total" texto="Os valores são somados em centavos inteiros." />
      </>,
    );
    clicar(botao('Fila'));
    fireEvent.click(botao('Total')); // sem pointerdown, como no teclado
    expect(painel('Fila')).not.toBeVisible();
    expect(painel('Total')).toBeVisible();
    expect(painel('Total')).toHaveFocus();
  });

  it('desmontar aberto não deixa ouvintes para trás', () => {
    const { unmount } = render(<InfoTip nome="Fila" texto={TEXTO} />);
    clicar(botao());
    unmount();
    const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true });
    document.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
  });

  it(`aceita ${LIMITE_TEXTO} caracteres e recusa ${LIMITE_TEXTO + 1}`, () => {
    expect(LIMITE_TEXTO).toBe(200);
    expect(() => render(<InfoTip nome="Fila" texto={'a'.repeat(200)} />)).not.toThrow();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<InfoTip nome="Total" texto={'a'.repeat(201)} />)).toThrow(
      /201 caracteres \(limite 200\)/,
    );
    vi.restoreAllMocks();
  });
});
