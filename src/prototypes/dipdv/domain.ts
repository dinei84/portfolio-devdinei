import { formatBRL, sumCents } from '../../lib/money';
import { CARDAPIO, INITIAL_DIPDV } from './fixtures';

export interface ItemCardapio {
  id: string;
  nome: string;
  /** Centavos inteiros. */
  preco: number;
}

export interface ItemComanda extends ItemCardapio {
  quantidade: number;
}

export interface Pedido {
  numero: number;
  /** Lugar na fila. Pode ter fração: o que vale é a ordem entre os pedidos. */
  posicao: number;
  itens: readonly ItemComanda[];
}

export interface ComandaState {
  comanda: readonly ItemComanda[];
  /** Sempre em ordem de `posicao`. */
  fila: readonly Pedido[];
  proximoNumero: number;
  /** Último pedido reordenado e a posição que ele tinha, para a tela mostrar o que mudou. */
  ultimoMovido: { numero: number; posicaoAnterior: number } | null;
  /** O que acabou de acontecer, lido pelo leitor de tela. */
  mensagem: string;
  /** Quantos avisos já saíram. Muda até quando o texto se repete, para ele ser lido de novo. */
  avisos: number;
}

export type Direcao = 'subir' | 'descer';

export type DipdvAction =
  | { type: 'adicionar'; id: string }
  | { type: 'enviar' }
  | { type: 'mover'; numero: number; direcao: Direcao }
  | { type: 'reset' };

/** Soma em centavos inteiros: preço × quantidade de cada linha. */
export const totalDosItens = (itens: readonly ItemComanda[]): number =>
  sumCents(...itens.map((item) => item.preco * item.quantidade));

/** Posição para a tela: 1.5 vira "1,5". */
export const formatarPosicao = (posicao: number): string =>
  posicao.toLocaleString('pt-BR', { maximumFractionDigits: 15 });

/**
 * Meio entre os vizinhos. No começo da fila, o vizinho de cima é o zero; no fim, não há vizinho
 * de baixo e a posição é a última mais um.
 */
export const posicaoEntre = (anterior = 0, proxima?: number): number =>
  proxima === undefined ? anterior + 1 : (anterior + proxima) / 2;

/**
 * Cada pedido posto no mesmo vão divide o espaço por dois. Abaixo deste vão (cerca de 40 trocas
 * seguidas no mesmo lugar), a fila é renumerada: 1, 2, 3...
 */
export const MENOR_VAO = 2 ** -40;

/** Move um pedido um lugar. Só a posição dele muda; os outros continuam os mesmos objetos. */
export function moverPedido(
  fila: readonly Pedido[],
  numero: number,
  direcao: Direcao,
): readonly Pedido[] {
  const origem = fila.findIndex((pedido) => pedido.numero === numero);
  const destino = origem + (direcao === 'subir' ? -1 : 1);
  if (origem < 0 || destino < 0 || destino >= fila.length) return fila;

  const outros = fila.filter((pedido) => pedido.numero !== numero);
  const anterior = destino > 0 ? outros[destino - 1].posicao : undefined;
  const proxima = destino < outros.length ? outros[destino].posicao : undefined;
  const movido = { ...fila[origem], posicao: posicaoEntre(anterior, proxima) };
  const nova = [...outros.slice(0, destino), movido, ...outros.slice(destino)];

  const semEspaco = proxima !== undefined && proxima - (anterior ?? 0) < MENOR_VAO;
  return semEspaco ? nova.map((pedido, i) => ({ ...pedido, posicao: i + 1 })) : nova;
}

function adicionar(state: ComandaState, id: string): ComandaState {
  const item = CARDAPIO.find((opcao) => opcao.id === id);
  if (!item) return state;
  const comanda = state.comanda.some((linha) => linha.id === id)
    ? state.comanda.map((linha) =>
        linha.id === id ? { ...linha, quantidade: linha.quantidade + 1 } : linha,
      )
    : [...state.comanda, { ...item, quantidade: 1 }];
  const total = formatBRL(totalDosItens(comanda));
  return { ...state, comanda, mensagem: `${item.nome} na comanda. Total: ${total}.` };
}

function enviar(state: ComandaState): ComandaState {
  if (state.comanda.length === 0) {
    return { ...state, mensagem: 'A comanda está vazia. Adicione um item antes de enviar.' };
  }
  const numero = state.proximoNumero;
  const posicao = posicaoEntre(state.fila.at(-1)?.posicao);
  return {
    ...state,
    comanda: [],
    fila: [...state.fila, { numero, posicao, itens: state.comanda }],
    proximoNumero: numero + 1,
    mensagem: `Pedido ${numero} entrou na fila, na posição ${formatarPosicao(posicao)}.`,
  };
}

function mover(state: ComandaState, numero: number, direcao: Direcao): ComandaState {
  const antes = state.fila.find((pedido) => pedido.numero === numero);
  if (!antes) return state;
  const fila = moverPedido(state.fila, numero, direcao);
  if (fila === state.fila) {
    const ponta = direcao === 'subir' ? 'primeiro' : 'último';
    return { ...state, mensagem: `O pedido ${numero} já é o ${ponta} da fila.` };
  }
  const lugar = fila.findIndex((pedido) => pedido.numero === numero);
  const posicao = formatarPosicao(fila[lugar].posicao);
  const renumerou = fila.some((p) => p.numero !== numero && !state.fila.includes(p));
  return {
    ...state,
    fila,
    ultimoMovido: { numero, posicaoAnterior: antes.posicao },
    mensagem: renumerou
      ? `Pedido ${numero} agora é o ${lugar + 1}º da fila. Acabou o espaço entre os vizinhos e a fila foi renumerada.`
      : `Pedido ${numero} agora é o ${lugar + 1}º da fila, na posição ${posicao}. Os outros não mudaram de posição.`,
  };
}

function aplicar(state: ComandaState, action: DipdvAction): ComandaState {
  switch (action.type) {
    case 'adicionar':
      return adicionar(state, action.id);
    case 'enviar':
      return enviar(state);
    case 'mover':
      return mover(state, action.numero, action.direcao);
    case 'reset':
      return INITIAL_DIPDV;
  }
}

/** Regras do vislumbre do DiPDV (T-11, CA-04). `reset` devolve o estado de fixtures.ts (CA-09). */
export function dipdvReducer(state: ComandaState, action: DipdvAction): ComandaState {
  const novo = aplicar(state, action);
  if (novo === state || action.type === 'reset') return novo;
  return { ...novo, avisos: state.avisos + 1 };
}
