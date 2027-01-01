import type { Caixa, Categoria, Comanda, Produto } from './domain';

/** Tudo aqui é fictício. Preços em centavos inteiros. */
export const LOJA = 'lanchonete-exemplo';
export const USUARIO = { nome: 'Operador', papel: 'ADMIN' };

/** Relógio parado do protótipo: a primeira renderização precisa ser sempre igual. */
export const AGORA = '20:47';

export const CATEGORIAS: readonly Categoria[] = [
  { id: 'lanches', nome: 'Lanches', icone: 'sanduiche', posicao: 0 },
  { id: 'porcoes', nome: 'Porções', icone: 'porcao', posicao: 1 },
  { id: 'cafeteria', nome: 'Cafeteria', icone: 'cafe', posicao: 3 },
  { id: 'bebidas', nome: 'Bebidas', icone: 'cerveja', posicao: 5 },
  { id: 'doces', nome: 'Doces', icone: 'bolo', posicao: 8 },
];

export const PRODUTOS: readonly Produto[] = [
  { id: 'agua', nome: 'Água mineral 500 ml', categoria: 'bebidas', preco: 450, estoque: 64 },
  { id: 'batata', nome: 'Batata frita', categoria: 'porcoes', preco: 2200, estoque: 40 },
  { id: 'bolo', nome: 'Bolo de cenoura', categoria: 'doces', preco: 950, estoque: 7 },
  { id: 'cafe', nome: 'Café coado', categoria: 'cafeteria', preco: 550, estoque: 90 },
  { id: 'cappuccino', nome: 'Cappuccino', categoria: 'cafeteria', preco: 1100, estoque: 35 },
  { id: 'coxinha', nome: 'Coxinha de frango', categoria: 'lanches', preco: 850, estoque: 28 },
  { id: 'guarana', nome: 'Guaraná lata', categoria: 'bebidas', preco: 650, estoque: 48 },
  { id: 'mandioca', nome: 'Mandioca frita', categoria: 'porcoes', preco: 2400, estoque: 18 },
  { id: 'misto', nome: 'Misto quente', categoria: 'lanches', preco: 1200, estoque: 30 },
  { id: 'pao-queijo', nome: 'Pão de queijo', categoria: 'cafeteria', preco: 600, estoque: 11 },
  { id: 'pastel', nome: 'Pastel de carne', categoria: 'lanches', preco: 1000, estoque: 22 },
  { id: 'pudim', nome: 'Pudim de leite', categoria: 'doces', preco: 1050, estoque: 9 },
  { id: 'suco', nome: 'Suco de laranja 400 ml', categoria: 'bebidas', preco: 1150, estoque: 26 },
  { id: 'x-bacon', nome: 'X-Bacon', categoria: 'lanches', preco: 2690, estoque: 24 },
  { id: 'x-salada', nome: 'X-Salada', categoria: 'lanches', preco: 2290, estoque: 25 },
];

/** Mais nova primeiro, como a API do app devolve. */
export const COMANDAS: readonly Comanda[] = [
  { id: 'c6', numero: '0418', nome: null, tipo: 'COUNTER', minutos: 3, itens: [] },
  {
    id: 'c5',
    numero: '0417',
    nome: 'Mesa 5',
    tipo: 'TABLE',
    minutos: 18,
    itens: [
      { produto: 'x-salada', quantidade: 2, preco: 2290 },
      { produto: 'batata', quantidade: 1, preco: 2200 },
      { produto: 'guarana', quantidade: 2, preco: 650 },
      { produto: 'pudim', quantidade: 1, preco: 1050 },
    ],
  },
  {
    id: 'c4',
    numero: '0416',
    nome: 'Retirada 12',
    tipo: 'COUNTER',
    minutos: 24,
    itens: [
      { produto: 'coxinha', quantidade: 4, preco: 850 },
      { produto: 'suco', quantidade: 1, preco: 1150 },
    ],
  },
  {
    id: 'c3',
    numero: '0415',
    nome: 'Mesa 2',
    tipo: 'TABLE',
    minutos: 37,
    itens: [
      { produto: 'cappuccino', quantidade: 2, preco: 1100 },
      { produto: 'bolo', quantidade: 2, preco: 950 },
      { produto: 'pao-queijo', quantidade: 3, preco: 600 },
    ],
  },
  {
    id: 'c2',
    numero: '0414',
    nome: 'Entrega 31',
    tipo: 'DELIVERY',
    minutos: 42,
    itens: [
      { produto: 'x-bacon', quantidade: 2, preco: 2690 },
      { produto: 'mandioca', quantidade: 1, preco: 2400 },
    ],
  },
  {
    id: 'c1',
    numero: '0413',
    nome: 'Mesa 8',
    tipo: 'TABLE',
    minutos: 75,
    itens: [
      { produto: 'pastel', quantidade: 3, preco: 1000 },
      { produto: 'agua', quantidade: 2, preco: 450 },
    ],
  },
];

export const CAIXA: Caixa = {
  abertoAs: '17:05',
  minutos: 222,
  abertura: 15000,
  dinheiro: 51250,
  pix: 91200,
  movimentos: [
    { id: 2, tipo: 'BLEEDING', hora: '19:30', descricao: 'Retirada para o cofre', valor: 12000 },
    { id: 1, tipo: 'SUPPLY', hora: '18:10', descricao: 'Moedas para troco', valor: 5000 },
  ],
};
