import { sumCents } from '../../lib/money';
import { HOJE, INITIAL_LIVRARIA } from './fixtures';

/*
 * Regras lidas no servidor do projeto real: transferência que abre a consignação, venda no PDV,
 * conferência de retorno sem revelar o enviado e acerto. Dinheiro sempre em centavos inteiros.
 */

export interface Livro {
  id: string;
  titulo: string;
  autor: string;
  isbn: string;
  /** Preço de venda de hoje, em centavos. */
  preco: number;
  /** Exemplares no depósito. */
  deposito: number;
  minimo: number;
}

export type StatusStand = 'OPEN' | 'OPERATING' | 'CLOSED' | 'SETTLED';

export interface Stand {
  id: string;
  nome: string;
  igreja: string;
  status: StatusStand;
  /** Data ISO (AAAA-MM-DD). */
  inicio: string;
}

export interface ItemConsignado {
  livroId: string;
  enviado: number;
  devolvido: number;
  vendido: number;
  /** Preço no momento da transferência. Nunca é recalculado. */
  precoNaTransferencia: number;
  /** Soma das vendas deste item, em centavos. */
  receita: number;
}

export type StatusConsignacao = 'OPEN' | 'OVERDUE' | 'CLOSED' | 'CANCELLED';

export interface Acerto {
  numero: string;
  data: string;
  unidades: number;
  vendas: number;
  descontos: number;
  perdas: number;
  total: number;
}

export interface Consignacao {
  id: string;
  protocolo: string;
  standId: string;
  status: StatusConsignacao;
  criada: string;
  retorno: string;
  itens: readonly ItemConsignado[];
  /** `null` até a conferência ser enviada; depois, o número do protocolo de recebimento. */
  recebimento: string | null;
  acerto: Acerto | null;
}

/** Contagem em andamento. Só o que foi digitado: nada aqui diz quanto o sistema espera. */
export interface Conferencia {
  consignacaoId: string;
  contagem: Readonly<Record<string, string>>;
  erro: { livroId: string; texto: string } | null;
}

export type Tela =
  | { nome: 'painel' }
  | { nome: 'stands' }
  | { nome: 'consignacoes' }
  | { nome: 'pdv' }
  | { nome: 'consignacao'; id: string };

export interface ItemCarrinho {
  livroId: string;
  quantidade: number;
}

export interface LivrariaState {
  tela: Tela;
  livros: readonly Livro[];
  stands: readonly Stand[];
  consignacoes: readonly Consignacao[];
  carrinho: { standId: string; itens: readonly ItemCarrinho[] };
  conferencia: Conferencia | null;
  /** Vendas feitas pelo visitante hoje: entram no painel. */
  vendasHoje: { pedidos: number; total: number };
  /** Próximo número de cada documento. */
  sequencia: { consignacao: number; recebimento: number; acerto: number };
  aviso: { texto: string; consignacaoId?: string } | null;
}

export interface ItemTransferencia {
  livroId: string;
  quantidade: number;
}

export type LivrariaAction =
  | { type: 'navegar'; tela: Tela }
  | { type: 'mudarStatusStand'; standId: string; status: 'OPERATING' | 'CLOSED' }
  | {
      type: 'transferir';
      standId: string;
      itens: readonly ItemTransferencia[];
      retorno: string;
    }
  | { type: 'corrigirItem'; id: string; livroId: string; quantidade: number; motivo: string }
  | { type: 'removerItem'; id: string; livroId: string; motivo: string }
  | { type: 'trocarStandDoCarrinho'; standId: string }
  | { type: 'mudarCarrinho'; livroId: string; quantidade: number }
  | { type: 'limparCarrinho' }
  | { type: 'vender' }
  | { type: 'iniciarConferencia'; id: string }
  | { type: 'contar'; livroId: string; valor: string }
  | { type: 'enviarConferencia' }
  | { type: 'fecharAcerto'; id: string }
  | { type: 'dispensarAviso' }
  | { type: 'reset' };

/* ---------- Consultas ---------- */

export const acharLivro = (state: LivrariaState, id: string) =>
  state.livros.find((livro) => livro.id === id);
export const acharStand = (state: LivrariaState, id: string) =>
  state.stands.find((stand) => stand.id === id);
export const acharConsignacao = (state: LivrariaState, id: string) =>
  state.consignacoes.find((consignacao) => consignacao.id === id);

const somar = <T>(lista: readonly T[], valor: (item: T) => number) =>
  lista.reduce((total, item) => total + valor(item), 0);

export const emAberto = ({ status }: Consignacao) => status === 'OPEN' || status === 'OVERDUE';
export const saldoDoItem = (item: ItemConsignado) => item.enviado - item.devolvido - item.vendido;

/** Exemplares de cada livro que estão no stand, somando as consignações em aberto. */
export function estoqueDoStand(state: LivrariaState, standId: string) {
  const saldos = new Map<string, number>();
  for (const consignacao of state.consignacoes) {
    if (consignacao.standId !== standId || !emAberto(consignacao) || consignacao.recebimento) {
      continue;
    }
    for (const item of consignacao.itens) {
      saldos.set(item.livroId, (saldos.get(item.livroId) ?? 0) + saldoDoItem(item));
    }
  }
  return [...saldos].flatMap(([id, quantidade]) => {
    const livro = acharLivro(state, id);
    return livro ? [{ livro, quantidade }] : [];
  });
}

export const totalDoCarrinho = (state: LivrariaState) =>
  sumCents(
    ...state.carrinho.itens.map(
      ({ livroId, quantidade }) => (acharLivro(state, livroId)?.preco ?? 0) * quantidade,
    ),
  );

/** Só dá para corrigir um item antes de qualquer venda ou devolução. */
export const itemEditavel = (consignacao: Consignacao, item: ItemConsignado) =>
  consignacao.status === 'OPEN' && item.vendido === 0 && item.devolvido === 0;

/** Vendas da consignação que ainda não foram acertadas. */
export const aAcertar = (consignacao: Consignacao) =>
  sumCents(...consignacao.itens.map((item) => item.receita));

export function resumoDoPainel(state: LivrariaState) {
  const abertas = state.consignacoes.filter(emAberto);
  const contar = (status: StatusStand) =>
    state.stands.filter((stand) => stand.status === status).length;
  const operando = contar('OPERATING');
  const aberto = contar('OPEN');
  const retorno = contar('CLOSED');
  return {
    stands: { total: operando + aberto + retorno, operando, aberto, retorno },
    saldo: sumCents(...abertas.map(aAcertar)),
    igrejas: new Set(abertas.map(({ standId }) => acharStand(state, standId)?.igreja)).size,
    exemplares: somar(abertas, ({ itens }) => somar(itens, (item) => item.enviado)),
  };
}

/** Livros abaixo do mínimo, com a mesma sugestão de compra do sistema real. */
export function estoqueBaixo(state: LivrariaState) {
  return state.livros
    .map((livro) => {
      const noStand = somar(
        state.stands,
        ({ id }) =>
          estoqueDoStand(state, id).find((linha) => linha.livro.id === livro.id)?.quantidade ?? 0,
      );
      const sugerido = Math.round(Math.max(livro.minimo * 2, livro.minimo + 30) / 10) * 10;
      return { livro, atual: livro.deposito + noStand, sugerido };
    })
    .filter(({ livro, atual }) => atual < livro.minimo)
    .sort((a, b) => b.livro.minimo - b.atual - (a.livro.minimo - a.atual));
}

/* ---------- Validações: devolvem a mensagem de erro ou `null` ---------- */

const inteiroPositivo = (n: number) => Number.isInteger(n) && n > 0;

export function erroNaTransferencia(
  state: LivrariaState,
  itens: readonly ItemTransferencia[],
  retorno: string,
): string | null {
  if (itens.length === 0) return 'Adicione ao menos um produto para transferir';
  for (const { livroId, quantidade } of itens) {
    const livro = acharLivro(state, livroId);
    if (!livro) return 'Produto não encontrado';
    if (!inteiroPositivo(quantidade)) return `Informe uma quantidade válida para "${livro.titulo}"`;
    if (quantidade > livro.deposito) {
      return `Estoque insuficiente para "${livro.titulo}": disponível ${livro.deposito}, solicitado ${quantidade}`;
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(retorno)) return 'Informe a data prevista de devolução';
  return null;
}

export function erroNaCorrecao(
  state: LivrariaState,
  id: string,
  livroId: string,
  quantidade: number,
  motivo: string,
): string | null {
  const item = acharConsignacao(state, id)?.itens.find((opcao) => opcao.livroId === livroId);
  const livro = acharLivro(state, livroId);
  if (!item || !livro) return 'Item não encontrado nesta consignação';
  if (!inteiroPositivo(quantidade)) return 'Informe uma quantidade válida (maior que zero)';
  if (quantidade === item.enviado) return 'A nova quantidade deve ser diferente da atual';
  if (quantidade - item.enviado > livro.deposito) {
    return `Estoque insuficiente no depósito para aumentar a quantidade: solicitado ${quantidade - item.enviado}, disponível ${livro.deposito}`;
  }
  return motivo.trim() ? null : 'Informe o motivo da correção';
}

/* ---------- Transições ---------- */

const mudarDeposito = (
  livros: readonly Livro[],
  diferencas: readonly { livroId: string; quantidade: number }[],
) =>
  livros.map((livro) => {
    const diferenca = somar(
      diferencas.filter((linha) => linha.livroId === livro.id),
      (linha) => linha.quantidade,
    );
    return diferenca === 0 ? livro : { ...livro, deposito: livro.deposito + diferenca };
  });

const trocar = (
  state: LivrariaState,
  id: string,
  mudar: (consignacao: Consignacao) => Consignacao,
) => state.consignacoes.map((opcao) => (opcao.id === id ? mudar(opcao) : opcao));

const numero = (prefixo: string, n: number, casas: number) =>
  `${prefixo}-${HOJE.slice(0, 4)}-${String(n).padStart(casas, '0')}`;

function transferir(
  state: LivrariaState,
  { standId, itens, retorno }: Extract<LivrariaAction, { type: 'transferir' }>,
): LivrariaState {
  const stand = acharStand(state, standId);
  if (stand?.status !== 'OPERATING' || erroNaTransferencia(state, itens, retorno)) return state;

  const n = state.sequencia.consignacao;
  const nova: Consignacao = {
    // Identificador curto e previsível: o real é o começo de um UUID.
    id: (0x9e3779b1 - n * 0x1003f).toString(16),
    protocolo: numero('c', n, 3),
    standId,
    status: 'OPEN',
    criada: HOJE,
    retorno,
    recebimento: null,
    acerto: null,
    itens: itens.map(({ livroId, quantidade }) => ({
      livroId,
      enviado: quantidade,
      devolvido: 0,
      vendido: 0,
      precoNaTransferencia: acharLivro(state, livroId)?.preco ?? 0,
      receita: 0,
    })),
  };
  const unidades = somar(itens, (item) => item.quantidade);
  return {
    ...state,
    livros: mudarDeposito(
      state.livros,
      itens.map(({ livroId, quantidade }) => ({ livroId, quantidade: -quantidade })),
    ),
    consignacoes: [nova, ...state.consignacoes],
    sequencia: { ...state.sequencia, consignacao: n + 1 },
    // Facilita o passo seguinte: o PDV já abre no stand que acabou de receber livros.
    carrinho: state.carrinho.itens.length > 0 ? state.carrinho : { standId, itens: [] },
    aviso: {
      texto: `Transferência confirmada: ${unidades} un. para ${stand.nome}. Consignação ${nova.protocolo} aberta.`,
      consignacaoId: nova.id,
    },
  };
}

function removerItem(state: LivrariaState, id: string, livroId: string): LivrariaState {
  const consignacao = acharConsignacao(state, id);
  const item = consignacao?.itens.find((opcao) => opcao.livroId === livroId);
  if (!consignacao || !item || !itemEditavel(consignacao, item)) return state;
  // Sem itens, a consignação é cancelada em vez de ficar aberta e vazia.
  const ultimo = consignacao.itens.length === 1;
  return {
    ...state,
    livros: mudarDeposito(state.livros, [{ livroId, quantidade: item.enviado }]),
    consignacoes: trocar(state, id, (opcao) => ({
      ...opcao,
      status: ultimo ? 'CANCELLED' : opcao.status,
      itens: opcao.itens.filter((linha) => linha.livroId !== livroId),
    })),
    carrinho: { ...state.carrinho, itens: [] },
    aviso: {
      texto: ultimo
        ? 'Consignação cancelada. O estoque voltou para o depósito.'
        : 'Item removido. O estoque voltou para o depósito.',
    },
  };
}

function mudarCarrinho(state: LivrariaState, livroId: string, quantidade: number): LivrariaState {
  const { standId, itens } = state.carrinho;
  const disponivel =
    estoqueDoStand(state, standId).find(({ livro }) => livro.id === livroId)?.quantidade ?? 0;
  const nova = Math.min(quantidade, disponivel);
  const jaTem = itens.some((item) => item.livroId === livroId);
  let novos: readonly ItemCarrinho[];
  if (nova <= 0) novos = itens.filter((item) => item.livroId !== livroId);
  else if (jaTem) {
    novos = itens.map((item) => (item.livroId === livroId ? { livroId, quantidade: nova } : item));
  } else novos = [...itens, { livroId, quantidade: nova }];
  return { ...state, carrinho: { standId, itens: novos } };
}

function vender(state: LivrariaState): LivrariaState {
  const { standId, itens } = state.carrinho;
  if (acharStand(state, standId)?.status !== 'OPERATING' || itens.length === 0) return state;
  const falta = new Map(itens.map((item) => [item.livroId, item.quantidade]));
  const consignacoes = state.consignacoes.map((consignacao) => {
    if (consignacao.standId !== standId || !emAberto(consignacao) || consignacao.recebimento) {
      return consignacao;
    }
    return {
      ...consignacao,
      itens: consignacao.itens.map((item) => {
        const vendidos = Math.min(falta.get(item.livroId) ?? 0, saldoDoItem(item));
        if (vendidos === 0) return item;
        falta.set(item.livroId, (falta.get(item.livroId) ?? 0) - vendidos);
        const preco = acharLivro(state, item.livroId)?.preco ?? 0;
        return {
          ...item,
          vendido: item.vendido + vendidos,
          receita: item.receita + preco * vendidos,
        };
      }),
    };
  });
  // Estoque insuficiente: nada é gravado.
  if ([...falta.values()].some((n) => n > 0)) return state;
  return {
    ...state,
    consignacoes,
    carrinho: { standId, itens: [] },
    vendasHoje: {
      pedidos: state.vendasHoje.pedidos + 1,
      total: state.vendasHoje.total + totalDoCarrinho(state),
    },
    aviso: null,
  };
}

function iniciarConferencia(state: LivrariaState, id: string): LivrariaState {
  const consignacao = acharConsignacao(state, id);
  if (!consignacao || !emAberto(consignacao) || consignacao.recebimento) return state;
  if (acharStand(state, consignacao.standId)?.status !== 'CLOSED') return state;
  return {
    ...state,
    conferencia: { consignacaoId: id, contagem: {}, erro: null },
    aviso: null,
  };
}

function enviarConferencia(state: LivrariaState): LivrariaState {
  const { conferencia } = state;
  const consignacao = conferencia && acharConsignacao(state, conferencia.consignacaoId);
  if (!conferencia || !consignacao) return state;
  const recusar = (livroId: string, texto: string): LivrariaState => ({
    ...state,
    conferencia: { ...conferencia, erro: { livroId, texto } },
  });

  const contados = new Map<string, number>();
  for (const item of consignacao.itens) {
    const digitado = (conferencia.contagem[item.livroId] ?? '').trim();
    // Vazio é pendente, não zero: quem não achou nenhum exemplar precisa digitar 0.
    if (digitado === '') return recusar(item.livroId, 'Item pendente de conferência');
    const quantidade = /^\d+$/.test(digitado) ? Number(digitado) : Number.NaN;
    // O erro é genérico de propósito: dizer o limite revelaria o número esperado.
    if (!(quantidade <= saldoDoItem(item))) {
      return recusar(item.livroId, 'Quantidade retornada inválida');
    }
    contados.set(item.livroId, quantidade);
  }

  const n = state.sequencia.recebimento;
  return {
    ...state,
    conferencia: null,
    sequencia: { ...state.sequencia, recebimento: n + 1 },
    livros: mudarDeposito(
      state.livros,
      [...contados].map(([livroId, quantidade]) => ({ livroId, quantidade })),
    ),
    consignacoes: trocar(state, consignacao.id, (opcao) => ({
      ...opcao,
      recebimento: numero('PR', n, 6),
      itens: opcao.itens.map((item) => ({
        ...item,
        devolvido: contados.get(item.livroId) ?? 0,
      })),
    })),
    aviso: {
      texto: `Conferência enviada. Protocolo ${numero('PR', n, 6)} emitido e estoque de volta ao depósito.`,
    },
  };
}

/** O acerto soma as vendas confirmadas, menos descontos e perdas. Exige o protocolo de recebimento. */
export function calcularAcerto(consignacao: Consignacao): Omit<Acerto, 'numero' | 'data'> {
  const vendas = aAcertar(consignacao);
  const [descontos, perdas] = [0, 0]; // fora do protótipo; no sistema real vêm de cadastros próprios
  return {
    unidades: somar(consignacao.itens, (item) => item.vendido),
    vendas,
    descontos,
    perdas,
    total: vendas - descontos - perdas,
  };
}

function fecharAcerto(state: LivrariaState, id: string): LivrariaState {
  const consignacao = acharConsignacao(state, id);
  if (!consignacao || !emAberto(consignacao) || !consignacao.recebimento) return state;
  const n = state.sequencia.acerto;
  const acerto = { ...calcularAcerto(consignacao), numero: numero('ACT', n, 6), data: HOJE };
  const consignacoes = trocar(state, id, (opcao) => ({ ...opcao, status: 'CLOSED', acerto }));
  const restam = consignacoes.some(
    (opcao) => opcao.standId === consignacao.standId && emAberto(opcao),
  );
  return {
    ...state,
    consignacoes,
    sequencia: { ...state.sequencia, acerto: n + 1 },
    stands: state.stands.map((stand) =>
      stand.id === consignacao.standId && !restam ? { ...stand, status: 'SETTLED' } : stand,
    ),
    aviso: { texto: `Acerto ${acerto.numero} fechado.` },
  };
}

/** Regras do protótipo. `reset` devolve o estado de fixtures.ts. */
export function livrariaReducer(state: LivrariaState, action: LivrariaAction): LivrariaState {
  switch (action.type) {
    case 'navegar':
      return { ...state, tela: action.tela, aviso: null };
    case 'mudarStatusStand': {
      const de = action.status === 'OPERATING' ? 'OPEN' : 'OPERATING';
      const stand = acharStand(state, action.standId);
      if (stand?.status !== de) return state;
      const stands = state.stands.map((opcao) =>
        opcao.id === stand.id ? { ...opcao, status: action.status } : opcao,
      );
      const aberta = state.consignacoes.find(
        (opcao) => opcao.standId === stand.id && emAberto(opcao),
      );
      const encerrou = action.status === 'CLOSED';
      return {
        ...state,
        stands,
        carrinho:
          encerrou && state.carrinho.standId === stand.id
            ? { standId: stands.find(({ status }) => status === 'OPERATING')?.id ?? '', itens: [] }
            : state.carrinho,
        aviso: encerrou
          ? {
              texto: `${stand.nome} encerrado.${aberta ? ' Falta conferir o retorno e fechar o acerto.' : ''}`,
              consignacaoId: aberta?.id,
            }
          : { texto: `${stand.nome} em operação. Já pode ser abastecido.` },
      };
    }
    case 'transferir':
      return transferir(state, action);
    case 'corrigirItem': {
      const { id, livroId, quantidade, motivo } = action;
      const consignacao = acharConsignacao(state, id);
      const item = consignacao?.itens.find((opcao) => opcao.livroId === livroId);
      if (!consignacao || !item || !itemEditavel(consignacao, item)) return state;
      if (erroNaCorrecao(state, id, livroId, quantidade, motivo)) return state;
      return {
        ...state,
        livros: mudarDeposito(state.livros, [{ livroId, quantidade: item.enviado - quantidade }]),
        consignacoes: trocar(state, id, (opcao) => ({
          ...opcao,
          itens: opcao.itens.map((linha) =>
            linha.livroId === livroId ? { ...linha, enviado: quantidade } : linha,
          ),
        })),
        carrinho: { ...state.carrinho, itens: [] },
        aviso: { texto: `Quantidade corrigida de ${item.enviado} para ${quantidade}.` },
      };
    }
    case 'removerItem':
      return action.motivo.trim() ? removerItem(state, action.id, action.livroId) : state;
    case 'trocarStandDoCarrinho':
      return { ...state, carrinho: { standId: action.standId, itens: [] } };
    case 'mudarCarrinho':
      return mudarCarrinho(state, action.livroId, action.quantidade);
    case 'limparCarrinho':
      return { ...state, carrinho: { ...state.carrinho, itens: [] } };
    case 'vender':
      return vender(state);
    case 'iniciarConferencia':
      return iniciarConferencia(state, action.id);
    case 'contar':
      return state.conferencia
        ? {
            ...state,
            conferencia: {
              ...state.conferencia,
              contagem: { ...state.conferencia.contagem, [action.livroId]: action.valor },
              erro:
                state.conferencia.erro?.livroId === action.livroId ? null : state.conferencia.erro,
            },
          }
        : state;
    case 'enviarConferencia':
      return enviarConferencia(state);
    case 'fecharAcerto':
      return fecharAcerto(state, action.id);
    case 'dispensarAviso':
      return { ...state, aviso: null };
    case 'reset':
      return INITIAL_LIVRARIA;
  }
}
