import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { AudiobookPrototype } from './AudiobookPrototype';
import { decidir, LEITURA_MS, LIMIAR, SEGUNDO_MS } from './domain';

const URL_DO_REPOSITORIO = 'https://github.com/dinei84/listening';
const botao = (name: string | RegExp) => screen.getByRole('button', { name });
const usar = (name: string | RegExp) => fireEvent.click(botao(name));
const passar = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const ler = (n: number) => {
  for (let i = 0; i < n; i += 1) passar(LEITURA_MS);
};
const texto = (el: Element) => el.textContent?.replace(/\s/g, ' ') ?? '';
const iniciar = () => {
  usar(/^Escolher/);
  usar('Iniciar conversão');
};
/** O que cada capítulo mostra: situação e as três etapas. */
const fila = () =>
  [...document.querySelectorAll('[data-capitulo]')].map((el) => [
    texto(within(el as HTMLElement).getByTestId('situacao')),
    ...[...el.querySelectorAll('dd')].map(texto),
  ]);
const regioes = () => within(screen.getByTestId('mensagem')).getAllByRole('status').map(texto);
const aviso = () => regioes().join('');
const tempo = () => texto(screen.getByTestId('tempo'));

describe('AudiobookPrototype (T-13, CA-06)', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    render(
      <AudiobookPrototype
        aviso={{ tipo: 'publico', url: URL_DO_REPOSITORIO }}
        contatoHref="/#contato"
      />,
    );
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('a legenda diz que é simulação e projeto em construção; o aviso leva ao repositório', () => {
    expect(
      screen.getByRole('group', {
        name: 'Protótipo experimental, dados fictícios · simulação, projeto em construção',
      }),
    ).toBeVisible();
    expect(screen.getByRole('link', { name: 'veja o repositório no GitHub' })).toHaveAttribute(
      'href',
      URL_DO_REPOSITORIO,
    );
  });

  it('escolho o PDF de exemplo e inicio, sem campo de upload', () => {
    expect(document.querySelector('input, form, audio, video')).toBeNull();
    expect(botao('Iniciar conversão')).toHaveAttribute('aria-disabled', 'true');
    usar('Iniciar conversão');
    expect(fila()).toEqual([]);
    expect(aviso()).toBe('Escolha o PDF de exemplo antes de iniciar.');
    iniciar();
    expect(fila().map(([situacao]) => situacao)).toEqual(['Em andamento', 'Na fila', 'Na fila']);
    expect(document.querySelector('input, form, audio, video')).toBeNull();
  });

  it('cada capítulo para na etapa certa da cadeia, e concluem um a um', () => {
    iniciar();
    expect(fila()[0]).toEqual(['Em andamento', 'lendo…', 'se precisar', 'se precisar']);
    ler(1);
    expect(fila()).toEqual([
      ['Concluído', '98% · aceitar', 'não precisou', 'não precisou'],
      ['Em andamento', 'lendo…', 'se precisar', 'se precisar'],
      ['Na fila', 'na fila', 'se precisar', 'se precisar'],
    ]);
    ler(1);
    expect(fila()[1]).toEqual([
      'Em andamento',
      '12% · próxima etapa: OCR',
      'lendo…',
      'se precisar',
    ]);
    ler(1);
    expect(fila()[1]).toEqual([
      'Concluído',
      '12% · próxima etapa: OCR',
      '93% · aceitar',
      'não precisou',
    ]);
    ler(1);
    expect(screen.queryByTestId('custo')).toBeNull();
    ler(1);
    expect(fila()[2]).toEqual([
      'Em andamento',
      '5% · próxima etapa: OCR',
      '54% · próxima etapa: API paga',
      'lendo…',
    ]);
    // O aviso de custo aparece antes de a API paga terminar, só neste capítulo, e continua depois.
    expect(document.querySelector('[data-capitulo="trem"]')).toContainElement(
      screen.getByTestId('custo'),
    );
    expect(screen.getByTestId('andamento')).toHaveTextContent('2 de 3 capítulos concluídos.');
    ler(1);
    expect(fila()[2].at(-1)).toBe('96% · aceitar');
    expect(screen.getByTestId('custo')).toBeVisible();
    expect(screen.getByTestId('andamento')).toHaveTextContent('3 de 3 capítulos concluídos.');
  });

  it('o player avança, pausa, continua e termina, com o tempo na barra', () => {
    iniciar();
    ler(1);
    expect(tempo()).toBe('0:00 / 1:30');
    usar('Iniciar player');
    passar(30 * SEGUNDO_MS);
    expect(tempo()).toBe('0:30 / 1:30');
    const barra = screen.getByRole('progressbar', { name: 'Tempo do Capítulo 1' });
    expect(barra).toHaveAttribute('aria-valuenow', '30');
    expect(barra).toHaveAttribute('aria-valuetext', '0:30 de 1:30');
    expect((barra.firstElementChild as HTMLElement).style.width).toMatch(/^33\.3/);
    usar('Pausar player');
    passar(10 * SEGUNDO_MS);
    expect(tempo()).toBe('0:30 / 1:30');
    usar('Continuar player');
    passar(60 * SEGUNDO_MS);
    expect(tempo()).toBe('1:30 / 1:30');
    expect(aviso()).toBe('Capítulo 1 chegou ao fim.');
    usar('Recomeçar player');
    expect(tempo()).toBe('0:00 / 1:30');
  });

  it('o limiar mostrado na tela é o mesmo que a cadeia usa', () => {
    expect(screen.getByTestId('limiar')).toHaveTextContent(`Limiar de confiança: ${LIMIAR}%`);
    const mostrado = Number(texto(screen.getByTestId('limiar')).match(/(\d+)%/)?.[1]);
    for (const etapa of ['extracao', 'ocr'] as const) {
      expect(decidir(etapa, mostrado)).toBe('aceitar');
      expect(decidir(etapa, mostrado - 1)).toBe('próxima etapa');
    }
  });

  it('o player corre 10 vezes mais rápido, como a tela diz', () => {
    expect(screen.getByText('Sem áudio. O tempo corre 10 vezes mais rápido.')).toBeVisible();
    iniciar();
    ler(1);
    usar('Iniciar player');
    // Tempo real, sem a constante: 3 segundos valem 30 do capítulo.
    passar(3000);
    expect(tempo()).toBe('0:30 / 1:30');
  });

  it('o player vem antes da fila, que cresce durante a conversão', () => {
    const player = screen.getByRole('region', { name: 'Player simulado' });
    const filaDeCapitulos = screen.getByRole('region', { name: 'Fila de capítulos' });
    expect(player.compareDocumentPosition(filaDeCapitulos)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });

  it('usar o player não atrasa nem adianta a fila', () => {
    iniciar();
    ler(1);
    usar('Iniciar player');
    passar(LEITURA_MS - 1);
    expect(fila()[1][1]).toBe('lendo…');
    passar(1);
    expect(fila()[1][1]).toBe('12% · próxima etapa: OCR');
  });

  it('outro capítulo entra no player do começo, e o foco fica no botão usado', () => {
    iniciar();
    ler(6);
    const trocar = botao('Pôr no player: Capítulo 3');
    trocar.focus();
    fireEvent.click(trocar);
    expect(tempo()).toBe('0:00 / 1:15');
    expect(botao('No player: Capítulo 3')).toHaveFocus();
    expect(botao('Pôr no player: Capítulo 1')).toHaveAttribute('aria-disabled', 'false');
  });

  it('indisponível, o botão segue focável, com o foco nele, e explica o motivo', () => {
    usar(/^Escolher/);
    const botaoIniciar = botao('Iniciar conversão');
    botaoIniciar.focus();
    fireEvent.click(botaoIniciar);
    expect(botaoIniciar).toHaveFocus();
    expect(botaoIniciar).toBeEnabled();
    fireEvent.click(botaoIniciar);
    expect(aviso()).toBe('A conversão já está em andamento.');
  });

  it('o aviso repetido entra na outra região, vazia, para ser lido de novo, todas as vezes', () => {
    usar('Iniciar conversão');
    let antes = regioes();
    expect(antes.filter(Boolean)).toEqual(['Escolha o PDF de exemplo antes de iniciar.']);
    for (let i = 0; i < 3; i += 1) {
      usar('Iniciar conversão');
      expect(regioes()).toEqual([...antes].reverse());
      antes = regioes();
    }
  });

  it('os dois ícones explicam o limiar e o último recurso (CA-16)', () => {
    for (const [nome, trecho] of [
      ['Limiar de confiança', 'O OCR só entra quando a nota da extração fica abaixo'],
      ['Último recurso pago', 'só entra quando a extração e o OCR não dão um texto confiável'],
    ]) {
      const icone = botao(`Sobre: ${nome}`);
      fireEvent.click(icone);
      expect(icone).toHaveAccessibleDescription(expect.stringContaining(trecho));
      fireEvent.click(icone);
    }
  });

  it('Reiniciar volta ao começo em qualquer momento e cancela o que estava em andamento (CA-09)', () => {
    const tela = () => texto(document.body).replace('Protótipo reiniciado', '');
    const inicio = tela();
    for (const leituras of [0, 3, 6]) {
      iniciar();
      ler(leituras);
      if (leituras > 0) usar('Iniciar player');
      usar('Reiniciar');
      expect(tela()).toBe(inicio);
      ler(3);
      expect(tela()).toBe(inicio);
      expect(vi.getTimerCount()).toBe(0);
    }
  });

  it('sair da página no meio do uso não deixa nada rodando', () => {
    iniciar();
    ler(1);
    usar('Iniciar player');
    expect(vi.getTimerCount()).toBe(2);
    cleanup();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('o fluxo inteiro não faz requisição, não toca áudio nem usa a voz do navegador (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    const speak = vi.fn();
    const audio = vi.fn();
    vi.stubGlobal('speechSynthesis', { speak });
    vi.stubGlobal('Audio', audio);
    vi.stubGlobal('AudioContext', audio);
    const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(async () => {});
    iniciar();
    ler(6);
    usar('Iniciar player');
    passar(90 * SEGUNDO_MS);
    usar('Reiniciar');
    for (const nada of [fetchMock, speak, audio, play]) expect(nada).not.toHaveBeenCalled();
    play.mockRestore();
  });

  it('não traz o que ficou de fora do vislumbre (CA-17)', () => {
    iniciar();
    ler(6);
    expect(screen.getByRole('group').textContent).not.toMatch(
      /upload|enviar arquivo|kokoro|voz|sqlite|salvar|baixar/i,
    );
    // Controles: Reiniciar, escolher, iniciar, 2 ícones, 3 capítulos e o player.
    expect(screen.getAllByRole('button')).toHaveLength(9);
    expect(screen.queryByRole('slider')).toBeNull();
  });
});
