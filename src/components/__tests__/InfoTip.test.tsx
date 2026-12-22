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

  it('no toque, o foco volta mesmo com o mousedown emulado depois; o toque seguinte não', async () => {
    render(
      <>
        <InfoTip nome="Fila" texto={TEXTO} />
        <p>área vazia</p>
      </>,
    );
    const area = screen.getByText('área vazia');
    const tirarFoco = () => act(() => (document.activeElement as HTMLElement | null)?.blur());
    clicar(botao());
    fireEvent.pointerDown(area);
    await proximoQuadro();
    tirarFoco(); // o navegador faz isto no mousedown emulado, ao levantar o dedo
    fireEvent.click(area);
    expect(botao()).toHaveFocus();

    clicar(area, { focavel: false });
    await proximoQuadro();
    expect(document.body).toHaveFocus();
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
