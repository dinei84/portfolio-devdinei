import { describe, expect, it } from 'vitest';
import {
  dipdvReducer,
  formatarPosicao,
  MENOR_VAO,
  moverPedido,
  posicaoEntre,
  totalDosItens,
  type ComandaState,
  type DipdvAction,
  type Pedido,
} from './domain';
import { CARDAPIO, INITIAL_DIPDV } from './fixtures';

const usar = (acoes: readonly DipdvAction[], inicio: ComandaState = INITIAL_DIPDV) =>
  acoes.reduce(dipdvReducer, inicio);
const ordem = (fila: readonly Pedido[]) => fila.map((pedido) => pedido.numero);
const posicoes = (fila: readonly Pedido[]) =>
  Object.fromEntries(fila.map((pedido) => [pedido.numero, pedido.posicao]));

describe('comanda e total (T-11)', () => {
  it('adiciona itens e soma a quantidade quando o item se repete', () => {
    const { comanda } = usar([
      { type: 'adicionar', id: 'cafe' },
      { type: 'adicionar', id: 'pastel' },
      { type: 'adicionar', id: 'cafe' },
    ]);
    expect(comanda.map((item) => [item.id, item.quantidade])).toEqual([
      ['cafe', 2],
      ['pastel', 1],
    ]);
  });

  it('o total é a soma dos itens em centavos inteiros', () => {
    const { comanda } = usar([
      { type: 'adicionar', id: 'cafe' },
      { type: 'adicionar', id: 'cafe' },
      { type: 'adicionar', id: 'coxinha' },
      { type: 'adicionar', id: 'suco' },
    ]);
    expect(totalDosItens(comanda)).toBe(650 + 650 + 835 + 1015);
    expect(totalDosItens([])).toBe(0);
  });

  it('não erra centavos onde a conta em reais com fração erraria', () => {
    const item = { id: 'x', nome: 'Exemplo', preco: 10, quantidade: 3 };
    expect(0.1 * 3).not.toBe(0.3);
    expect(totalDosItens([item])).toBe(30);
  });

  it('todo preço do cardápio é um inteiro de centavos', () => {
    for (const item of CARDAPIO) expect(Number.isSafeInteger(item.preco)).toBe(true);
  });

  it('ignora item que não está no cardápio', () => {
    expect(usar([{ type: 'adicionar', id: 'nao-existe' }])).toBe(INITIAL_DIPDV);
  });
});

describe('enviar à fila (T-11)', () => {
  it('com 2 itens, cria o pedido no fim da fila e esvazia a comanda', () => {
    const state = usar([
      { type: 'adicionar', id: 'cafe' },
      { type: 'adicionar', id: 'pao' },
      { type: 'enviar' },
    ]);
    expect(state.comanda).toEqual([]);
    expect(ordem(state.fila)).toEqual([101, 102, 103, 104]);
    expect(state.fila[3].posicao).toBe(4);
    expect(totalDosItens(state.fila[3].itens)).toBe(1540);
    expect(state.proximoNumero).toBe(105);
  });

  it('com a comanda vazia, a fila não muda e a mensagem explica', () => {
    const state = usar([{ type: 'enviar' }]);
    expect(state.fila).toBe(INITIAL_DIPDV.fila);
    expect(state.proximoNumero).toBe(104);
    expect(state.mensagem).toMatch(/comanda está vazia/);
  });
});

describe('reordenar com posição fracionária (T-11)', () => {
  const quatro = usar([{ type: 'adicionar', id: 'cafe' }, { type: 'enviar' }]);

  it('o pedido movido recebe o meio dos vizinhos e os outros não mudam', () => {
    const state = usar([{ type: 'mover', numero: 104, direcao: 'subir' }], quatro);
    expect(ordem(state.fila)).toEqual([101, 102, 104, 103]);
    expect(posicoes(state.fila)).toEqual({ 101: 1, 102: 2, 104: 2.5, 103: 3 });
    for (const pedido of quatro.fila.filter((p) => p.numero !== 104)) {
      expect(state.fila).toContain(pedido); // o mesmo objeto, sem nenhuma alteração
    }
    expect(state.ultimoMovido).toEqual({ numero: 104, posicaoAnterior: 4 });
  });

  it('descer também muda só o pedido movido', () => {
    const state = usar([{ type: 'mover', numero: 101, direcao: 'descer' }]);
    expect(posicoes(state.fila)).toEqual({ 102: 2, 101: 2.5, 103: 3 });
    expect(ordem(state.fila)).toEqual([102, 101, 103]);
  });

  it('nas pontas usa o zero como vizinho de cima e o último mais um no fim', () => {
    const fila = INITIAL_DIPDV.fila;
    expect(posicoes(moverPedido(fila, 102, 'subir'))).toEqual({ 102: 0.5, 101: 1, 103: 3 });
    expect(posicoes(moverPedido(fila, 102, 'descer'))).toEqual({ 101: 1, 103: 3, 102: 4 });
    expect(posicaoEntre()).toBe(1);
  });

  it('o primeiro não sobe, o último não desce e pedido desconhecido não faz nada', () => {
    const fila = INITIAL_DIPDV.fila;
    expect(moverPedido(fila, 101, 'subir')).toBe(fila);
    expect(moverPedido(fila, 103, 'descer')).toBe(fila);
    expect(moverPedido(fila, 999, 'descer')).toBe(fila);
    const state = usar([{ type: 'mover', numero: 101, direcao: 'subir' }]);
    expect(state.fila).toBe(fila);
    expect(state.ultimoMovido).toBeNull();
    expect(state.mensagem).toBe('O pedido 101 já é o primeiro da fila.');
  });

  it('sem espaço entre os vizinhos, renumera a fila e mantém a ordem', () => {
    const itens = INITIAL_DIPDV.fila[0].itens;
    const fila = [
      { numero: 1, posicao: 1, itens },
      { numero: 2, posicao: 1 + MENOR_VAO / 2, itens },
      { numero: 3, posicao: 2, itens },
    ];
    expect(posicoes(moverPedido(fila, 3, 'subir'))).toEqual({ 1: 1, 3: 2, 2: 3 });
  });

  it('na renumeração, a mensagem diz que a fila foi renumerada, e não que os outros ficaram', () => {
    // Uso real: o terceiro sobe para entre os dois primeiros até acabar o espaço.
    let state = quatro;
    let trocas = 0;
    let numero: number;
    do {
      expect(trocas).toBeLessThan(60);
      numero = state.fila[2].numero;
      state = usar([{ type: 'mover', numero, direcao: 'subir' }], state);
      trocas += 1;
      if (state.fila[2].posicao !== 3) {
        expect(state.mensagem).toMatch(/Os outros não mudaram de posição\.$/);
      }
    } while (state.fila[2].posicao !== 3);

    expect(trocas).toBeGreaterThan(40);
    expect(state.fila.map((pedido) => pedido.posicao)).toEqual([1, 2, 3, 4]);
    expect(state.mensagem).toBe(
      `Pedido ${numero} agora é o 2º da fila. Acabou o espaço entre os vizinhos e a fila foi renumerada.`,
    );
  });

  it('depois de centenas de trocas, a ordem continua certa e sem posições repetidas', () => {
    let state = quatro;
    for (let i = 0; i < 400; i += 1) {
      const numero = state.fila[i % 2 === 0 ? 2 : 1].numero;
      const esperada = ordem(moverPedido(state.fila, numero, 'subir'));
      state = usar([{ type: 'mover', numero, direcao: 'subir' }], state);
      expect(ordem(state.fila)).toEqual(esperada);
      const valores = state.fila.map((pedido) => pedido.posicao);
      expect(valores[0]).toBeGreaterThan(0);
      for (let j = 1; j < valores.length; j += 1) {
        expect(valores[j]).toBeGreaterThan(valores[j - 1]);
      }
    }
  });

  it('mostra a posição com vírgula', () => {
    expect(formatarPosicao(2.5)).toBe('2,5');
    expect(formatarPosicao(3)).toBe('3');
  });
});

describe('reset (CA-09)', () => {
  it('devolve o estado inicial de fixtures.ts', () => {
    const inicial = structuredClone(INITIAL_DIPDV);
    const usado = usar([
      { type: 'adicionar', id: 'bolo' },
      { type: 'enviar' },
      { type: 'mover', numero: 104, direcao: 'subir' },
      { type: 'adicionar', id: 'cafe' },
    ]);
    expect(usado).not.toEqual(inicial);
    expect(dipdvReducer(usado, { type: 'reset' })).toEqual(inicial);
  });
});
