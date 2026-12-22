import type { ComandaState, ItemCardapio, ItemComanda } from './domain';

/** Cardápio fictício. Preços em centavos inteiros. */
export const CARDAPIO: readonly ItemCardapio[] = [
  { id: 'cafe', nome: 'Café coado', preco: 650 },
  { id: 'pao', nome: 'Pão na chapa', preco: 890 },
  { id: 'pastel', nome: 'Pastel de queijo', preco: 1190 },
  { id: 'coxinha', nome: 'Coxinha', preco: 835 },
  { id: 'suco', nome: 'Suco de laranja', preco: 1015 },
  { id: 'bolo', nome: 'Bolo de cenoura', preco: 1110 },
];

const linha = (id: string, quantidade: number): ItemComanda => {
  const item = CARDAPIO.find((opcao) => opcao.id === id);
  if (!item) throw new Error(`Item "${id}" não está no cardápio.`);
  return { ...item, quantidade };
};

/** Estado inicial: comanda vazia e três pedidos fictícios já na fila, prontos para reordenar. */
export const INITIAL_DIPDV: ComandaState = {
  comanda: [],
  fila: [
    { numero: 101, posicao: 1, itens: [linha('cafe', 2), linha('pao', 1)] },
    { numero: 102, posicao: 2, itens: [linha('pastel', 2), linha('suco', 2)] },
    { numero: 103, posicao: 3, itens: [linha('bolo', 1)] },
  ],
  proximoNumero: 104,
  ultimoMovido: null,
  mensagem: '',
  avisos: 0,
};
