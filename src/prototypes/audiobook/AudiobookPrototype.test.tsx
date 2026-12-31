import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { AudiobookPrototype, RELOGIO_MS, WORKER_MS } from './AudiobookPrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const player = () => within(screen.getByRole('region', { name: 'Player' }));
const linha = (titulo: RegExp) => {
  const li = screen.getByRole('button', { name: titulo }).closest('li');
  if (!li) throw new Error('Livro fora da lista');
  return within(li);
};
const enviar = (arquivo: RegExp) => {
  usar(/Escolher arquivo/);
  usar(arquivo);
  usar('Enviar');
};

describe('AudiobookPrototype', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(
      <AudiobookPrototype
        aviso={{ tipo: 'publico', url: 'https://github.com/dinei84/listening' }}
        contatoHref="/#contato"
      />,
    );
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('do envio ao player: fila, extração, custo, síntese e reprodução, sem rede nem áudio', () => {
    const { fetchMock } = installNetworkGuard();
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => {});
    enviar(/^Esaú e Jacó/);
    expect(player().getByText('Status: Na fila — aguardando processamento')).toBeTruthy();
    fireEvent.click(linha(/^Esaú e Jacó/).getByRole('button', { name: 'Processar agora' }));
    passar(WORKER_MS);
    expect(player().getByText('Status: Extraindo')).toBeTruthy();
    passar(3 * WORKER_MS);
    expect(player().getByText(/34 de 376 trechos \(9,0%\)/)).toBeTruthy();
    usar('Confirmar custo estimado');
    passar(45 * WORKER_MS);
    expect(player().getByText('Pronto.')).toBeTruthy();
    expect(screen.getByText('Tocando, sem som', { exact: false })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(play).not.toHaveBeenCalled();
    play.mockRestore();
  });

  it('PDF escaneado avisa que o OCR assumiu', () => {
    enviar(/^Apostila/);
    fireEvent.click(linha(/^Apostila/).getByRole('button', { name: 'Processar agora' }));
    passar(4 * WORKER_MS);
    expect(player().getByText(/lendo as páginas por OCR/)).toBeTruthy();
  });

  it('enviar sem arquivo mostra o erro', () => {
    usar('Enviar');
    expect(screen.getAllByText('Selecione um arquivo PDF.')).toHaveLength(2); // tela e leitor
  });

  it('play faz o tempo andar e pausa o segura', () => {
    expect(screen.getByTestId('tempo').textContent).toBe('31:28 / 1:36:02');
    usar('Play/Pause');
    passar(4 * RELOGIO_MS);
    expect(screen.getByTestId('tempo').textContent).toBe('31:30 / 1:36:02');
    usar('Play/Pause');
    passar(4 * RELOGIO_MS);
    expect(screen.getByTestId('tempo').textContent).toBe('31:30 / 1:36:02');
  });

  it('Esc cancela a exclusão; OK deleta e esconde o player; Reiniciar restaura', () => {
    usar('Deletar O Alienista.pdf');
    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });
    expect(screen.queryByRole('alertdialog')).toBeNull();
    usar('Deletar O Alienista.pdf');
    usar('OK');
    expect(screen.queryByRole('region', { name: 'Player' })).toBeNull();
    usar('Reiniciar');
    expect(player().getByText('Livro: O Alienista.pdf')).toBeTruthy();
  });
});
