import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { GamefamilyPrototype } from './GamefamilyPrototype';

const minha = () => within(screen.getByRole('region', { name: 'Sua tela' }));
const daBia = () => within(screen.getByRole('region', { name: 'Celular da Bia' }));
const usar = (name: string) => fireEvent.click(minha().getByRole('button', { name }));
const passar = (segundos: number) => act(() => vi.advanceTimersByTime(segundos * 1000));

/** O jsdom não tem PointerEvent completo: um MouseEvent com `pointerId` basta para a folha. */
function riscar() {
  const folha = minha().getByRole('img', { name: 'Sua folha de desenho' });
  const alvo = folha.nextElementSibling as HTMLCanvasElement;
  alvo.getBoundingClientRect = () => new DOMRect(0, 0, 100, 100);
  const evento = (tipo: string, x: number, y: number) =>
    Object.assign(new MouseEvent(tipo, { clientX: x, clientY: y, bubbles: true }), {
      pointerId: 1,
    });
  act(() => {
    alvo.dispatchEvent(evento('pointerdown', 10, 10));
    for (const [x, y] of [
      [90, 10],
      [90, 90],
      [10, 90],
    ])
      alvo.dispatchEvent(evento('pointermove', x, y));
    alvo.dispatchEvent(evento('pointerup', 10, 90));
  });
}

function comecarADesenhar() {
  usar('Começar partida');
  fireEvent.click(minha().getByRole('button', { name: /^caranguejo/ }));
  usar('PRONTO!');
}

describe('GamefamilyPrototype', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  const abrir = () =>
    render(
      <GamefamilyPrototype
        aviso={{ tipo: 'publico', url: 'https://github.com/dinei84/gamefamily' }}
        contatoHref="/#contato"
      />,
    );

  it('desenho, a família adivinha e a vez passa para a Bia, sem usar a rede', () => {
    const { fetchMock } = installNetworkGuard();
    abrir();
    fireEvent.click(minha().getByRole('radio', { name: '90 s' }));
    expect(daBia().getByText('90 s')).toBeInTheDocument();

    comecarADesenhar();
    expect(minha().getByText('Comece em 10 s')).toBeInTheDocument();
    // A palavra não aparece no celular de quem adivinha.
    expect(daBia().queryByText('caranguejo')).toBeNull();
    expect(daBia().getByRole('img', { name: 'Palavra com 10 letras' })).toBeInTheDocument();

    riscar();
    expect(minha().queryByText(/^Comece em/)).toBeNull();
    passar(36);
    expect(minha().getByText('A palavra era')).toBeInTheDocument();
    expect(minha().getByRole('list', { name: 'Pontos do turno' })).toHaveTextContent(
      'Você desenhou+100',
    );

    usar('Continuar agora');
    expect(minha().getByRole('heading', { name: 'Bia está escolhendo a palavra' })).toBeVisible();
    passar(5);
    const campo = minha().getByRole('textbox', { name: 'Seu palpite' });
    fireEvent.change(campo, { target: { value: 'sorvtee' } });
    fireEvent.submit(campo);
    expect(minha().getByText('Quase! Está muito perto.')).toBeInTheDocument();
    fireEvent.change(campo, { target: { value: 'Sorvete' } });
    fireEvent.submit(campo);
    expect(minha().getByText(/^Você acertou! \+\d+\. Agora é só assistir\.$/)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('a janela de ajuda recebe o foco, fecha com Esc e o devolve', () => {
    abrir();
    usar('Começar partida');
    const ajuda = minha().getByRole('button', { name: 'Como se joga' });
    ajuda.focus();
    fireEvent.click(ajuda);
    const janela = minha().getByRole('dialog', { name: 'Como se joga' });
    expect(janela).toHaveFocus();
    fireEvent.keyDown(janela, { key: 'Escape' });
    passar(0.1);
    expect(minha().queryByRole('dialog')).toBeNull();
    expect(ajuda).toHaveFocus();
  });

  it('Reiniciar volta à sala, e nenhum relógio sobra ao reiniciar ou sair', () => {
    const { unmount } = abrir();
    comecarADesenhar();
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(minha().getByRole('button', { name: 'Começar partida' })).toBeVisible();
    passar(5);
    expect(vi.getTimerCount()).toBe(0);
    comecarADesenhar();
    riscar();
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
