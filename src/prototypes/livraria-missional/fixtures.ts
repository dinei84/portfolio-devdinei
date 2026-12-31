import type { Consignacao, ItemConsignado, LivrariaState } from './domain';

/*
 * Dados fictícios e fixos. Títulos, autores, igrejas e números foram inventados; os ISBN usam um
 * prefixo sem editora. "Hoje" é uma data fixa para a primeira tela ser sempre a mesma.
 */
export const HOJE = '2026-11-20';

/** Receita por dia, em reais inteiros, dos últimos 90 dias (o último é hoje, até agora). */
const RECEITA = [
  120, 0, 210, 340, 90, 0, 0, 180, 260, 410, 520, 230, 0, 60, 150, 310, 280, 460, 610, 340, 80, 0,
  190, 270, 330, 540, 680, 290, 70, 0, 160, 240, 380, 420, 590, 310, 0, 90, 220, 300, 450, 720, 810,
  360, 110, 0, 200, 340, 290, 480, 650, 330, 60, 0, 170, 260, 390, 560, 740, 380, 0, 130, 240, 420,
  380, 690, 930, 510, 160, 90, 310, 450, 520, 840, 1120, 640, 210, 140, 380, 560, 470, 910, 1280,
  720, 260, 190, 430, 610, 780, 540,
] as const;

const diaISO = (diasAtras: number) =>
  new Date(Date.UTC(2026, 10, 20 - diasAtras)).toISOString().slice(0, 10);

export const PONTOS_DE_VENDA = RECEITA.map((reais, i) => ({
  data: diaISO(RECEITA.length - 1 - i),
  receita: reais * 100,
  pedidos: Math.ceil(reais / 74),
}));

export const EMAIL_FICTICIO = 'admin@exemplo.test';

const item = (
  livroId: string,
  enviado: number,
  vendido: number,
  preco: number,
  devolvido = 0,
): ItemConsignado => ({
  livroId,
  enviado,
  vendido,
  devolvido,
  precoNaTransferencia: preco,
  receita: vendido * preco,
});

const CONSIGNACOES: readonly Consignacao[] = [
  {
    id: 'b41f07c2',
    protocolo: 'c-2026-031',
    standId: 'colina',
    status: 'OPEN',
    criada: '2026-11-12',
    retorno: '2026-11-29',
    recebimento: null,
    acerto: null,
    itens: [
      item('farol', 24, 15, 3990),
      // Enviado por R$ 29,90; o catálogo já está em R$ 34,90. A pré-conta mantém o preço antigo.
      item('cartas', 18, 9, 2990),
      item('jardim', 12, 4, 4490),
      item('mesa', 10, 0, 5250),
    ],
  },
  {
    id: '7ae2d95b',
    protocolo: 'c-2026-030',
    standId: 'aurora',
    status: 'OVERDUE',
    criada: '2026-10-30',
    retorno: '2026-11-15',
    recebimento: null,
    acerto: null,
    itens: [
      item('caminho', 20, 13, 3650),
      item('farol', 16, 11, 3990),
      item('infancia', 14, 6, 2890),
    ],
  },
  {
    id: '3c80fa16',
    protocolo: 'c-2026-029',
    standId: 'serra',
    status: 'OPEN',
    criada: '2026-10-26',
    retorno: '2026-12-06',
    recebimento: null,
    acerto: null,
    itens: [item('jardim', 15, 5, 4490), item('silencio', 20, 6, 3290)],
  },
  {
    id: 'e95d12a8',
    protocolo: 'c-2026-028',
    standId: 'esperanca',
    status: 'CLOSED',
    criada: '2026-10-08',
    retorno: '2026-10-25',
    recebimento: 'PR-2026-000021',
    acerto: {
      numero: 'ACT-2026-000019',
      data: '2026-10-27',
      unidades: 41,
      vendas: 149_590,
      descontos: 0,
      perdas: 0,
      total: 149_590,
    },
    itens: [
      item('farol', 20, 17, 3990, 3),
      item('silencio', 16, 14, 3290, 2),
      item('caminho', 12, 10, 3570, 2),
    ],
  },
];

export const INITIAL_LIVRARIA: LivrariaState = {
  tela: { nome: 'painel' },
  livros: [
    ['farol', 'O Farol de Papel', 'Helena Duarte', '978-65-00000-01-1', 3990, 86, 60],
    ['cartas', 'Cartas ao Vento Sul', 'Marina Alvim', '978-65-00000-02-8', 3490, 9, 40],
    ['jardim', 'Jardim de Inverno', 'Otávio Reis', '978-65-00000-03-5', 4490, 42, 30],
    ['mesa', 'À Mesa com Vizinhos', 'Clara Monteiro', '978-65-00000-04-2', 5250, 8, 40],
    ['caminho', 'Caminho de Terra', 'Elias Prado', '978-65-00000-05-9', 3650, 55, 40],
    ['infancia', 'Histórias para Dormir Cedo', 'Lia Fontes', '978-65-00000-06-6', 2890, 12, 35],
    ['silencio', 'O Livro do Silêncio', 'Bento Salles', '978-65-00000-07-3', 3290, 11, 45],
  ].map(([id, titulo, autor, isbn, preco, deposito, minimo]) => ({
    id: String(id),
    titulo: String(titulo),
    autor: String(autor),
    isbn: String(isbn),
    preco: Number(preco),
    deposito: Number(deposito),
    minimo: Number(minimo),
  })),
  stands: [
    {
      id: 'lago',
      nome: 'Feira da Primavera',
      igreja: 'Comunidade do Lago',
      status: 'OPERATING',
      inicio: '2026-11-19',
    },
    {
      id: 'colina',
      nome: 'Semana Literária',
      igreja: 'Igreja da Colina',
      status: 'OPERATING',
      inicio: '2026-11-12',
    },
    {
      id: 'serra',
      nome: 'Encontro de Famílias',
      igreja: 'Igreja do Alto da Serra',
      status: 'OPERATING',
      inicio: '2026-10-26',
    },
    {
      id: 'aurora',
      nome: 'Retiro de Outubro',
      igreja: 'Comunidade Aurora',
      status: 'CLOSED',
      inicio: '2026-10-30',
    },
    {
      id: 'pomar',
      nome: 'Feira do Livro Infantil',
      igreja: 'Igreja do Pomar',
      status: 'OPEN',
      inicio: '2026-12-01',
    },
    {
      id: 'esperanca',
      nome: 'Congresso de Jovens',
      igreja: 'Comunidade Boa Esperança',
      status: 'SETTLED',
      inicio: '2026-10-08',
    },
  ],
  consignacoes: CONSIGNACOES,
  carrinho: { standId: 'colina', itens: [] },
  conferencia: null,
  vendasHoje: { pedidos: 0, total: 0 },
  sequencia: { consignacao: 32, recebimento: 22, acerto: 20 },
  aviso: null,
};
