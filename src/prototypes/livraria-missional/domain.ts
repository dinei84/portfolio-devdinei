import { formatBRL, sumCents } from '../../lib/money';
import { INITIAL_LIVRARIA } from './fixtures';

export interface Titulo {
  id: string;
  nome: string;
  /** Preço de hoje no catálogo, em centavos inteiros. */
  preco: number;
  /** Exemplares no depósito. */
  saldo: number;
}

/** Livros de um título que foram ao estande com o mesmo preço. */
export interface Remessa {
  id: string;
  tituloId: string;
  nome: string;
  /** Preço congelado na transferência, em centavos inteiros. Nunca é recalculado. */
  preco: number;
  /** Exemplares ainda no estande. */
  saldo: number;
  /** Vendidos desde o último acerto. */
  vendidos: number;
}

export interface LinhaAcerto {
  id: string;
  nome: string;
  preco: number;
  vendidos: number;
  devolvidos: number;
  /** Continuam no estande, em consignação, sem cobrança. */
  restantes: number;
}

export interface Acerto {
  fechado: boolean;
  linhas: readonly LinhaAcerto[];
}

export interface LivrariaState {
  /** `conferencia` esconde o saldo do estande; `acerto` espera o fechamento. */
  etapa: 'venda' | 'conferencia' | 'acerto';
  deposito: readonly Titulo[];
  estande: readonly Remessa[];
  /** O que está digitado em cada campo de transferência, por título. */
  quantidades: Readonly<Record<string, string>>;
  /** O que está digitado em cada campo da conferência, por remessa. Vazio conta como zero. */
  contagem: Readonly<Record<string, string>>;
  /** O acerto em aberto ou o último fechado. */
  acerto: Acerto | null;
  erro: { campo: string; texto: string } | null;
  /** O que acabou de acontecer, lido pelo leitor de tela. */
  mensagem: string;
  /** Quantos avisos já saíram. Muda até quando o texto se repete, para ele ser lido de novo. */
  avisos: number;
}

export type LivrariaAction =
  | { type: 'digitarQuantidade'; titulo: string; valor: string }
  | { type: 'transferir'; titulo: string }
  | { type: 'vender'; remessa: string }
  | { type: 'iniciarConferencia' }
  | { type: 'digitarContagem'; remessa: string; valor: string }
  | { type: 'confirmarContagem' }
  | { type: 'fecharAcerto' }
  | { type: 'reset' };

export const campoQuantidade = (titulo: string): string => `quantidade-${titulo}`;
export const campoContagem = (remessa: string): string => `contagem-${remessa}`;

/** Só o que foi vendido é cobrado, pelo preço congelado. */
export const totalDoAcerto = (linhas: readonly LinhaAcerto[]): number =>
  sumCents(...linhas.map((linha) => linha.preco * linha.vendidos));

const exemplares = (n: number): string => (n === 1 ? '1 exemplar' : `${n} exemplares`);

/** Digitar num campo tira só o erro dele. */
const erroDosOutros = ({ erro }: LivrariaState, campo: string) =>
  erro?.campo === campo ? null : erro;

/** Número inteiro digitado, ou `null` se não for um. */
const lerInteiro = (valor: string): number | null =>
  /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : null;

/** Não mexe no erro de um campo: ele só sai quando o campo muda ou a contagem é enviada de novo. */
const avisar = (state: LivrariaState, mensagem: string): LivrariaState => ({
  ...state,
  mensagem,
  avisos: state.avisos + 1,
});
const recusar = (state: LivrariaState, campo: string, texto: string): LivrariaState => ({
  ...avisar(state, texto),
  erro: { campo, texto },
});

const PAUSADO = {
  conferencia: 'Termine a conferência e o acerto antes de transferir ou vender.',
  acerto: 'Feche o acerto antes de transferir ou vender.',
};

function transferir(state: LivrariaState, id: string): LivrariaState {
  const titulo = state.deposito.find((opcao) => opcao.id === id);
  if (!titulo) return state;
  if (state.etapa !== 'venda') return avisar(state, PAUSADO[state.etapa]);

  const campo = campoQuantidade(id);
  const quantidade = lerInteiro(state.quantidades[id] ?? '');
  if (!quantidade) return recusar(state, campo, 'Digite um número inteiro, a partir de 1.');
  if (quantidade > titulo.saldo) {
    const texto =
      titulo.saldo === 0
        ? 'Não há exemplares no depósito.'
        : `Há só ${exemplares(titulo.saldo)} no depósito.`;
    return recusar(state, campo, texto);
  }

  // O preço faz parte da remessa: o mesmo título com outro preço vira outra linha no estande.
  const remessaId = `${id}-${titulo.preco}`;
  const existe = state.estande.some((remessa) => remessa.id === remessaId);
  const { nome, preco } = titulo;
  const estande = existe
    ? state.estande.map((remessa) =>
        remessa.id === remessaId ? { ...remessa, saldo: remessa.saldo + quantidade } : remessa,
      )
    : [
        ...state.estande,
        { id: remessaId, tituloId: id, nome, preco, saldo: quantidade, vendidos: 0 },
      ];
  return avisar(
    {
      ...state,
      estande,
      deposito: state.deposito.map((opcao) =>
        opcao.id === id ? { ...opcao, saldo: opcao.saldo - quantidade } : opcao,
      ),
    },
    `${nome}: ${exemplares(quantidade)} para o estande, com o preço congelado em ${formatBRL(preco)}.`,
  );
}

function vender(state: LivrariaState, id: string): LivrariaState {
  const remessa = state.estande.find((opcao) => opcao.id === id);
  if (!remessa) return state;
  if (state.etapa !== 'venda') return avisar(state, PAUSADO[state.etapa]);
  if (remessa.saldo === 0) return avisar(state, `${remessa.nome}: não há mais no estande.`);
  const vendida = { ...remessa, saldo: remessa.saldo - 1, vendidos: remessa.vendidos + 1 };
  return avisar(
    { ...state, estande: state.estande.map((opcao) => (opcao.id === id ? vendida : opcao)) },
    `${remessa.nome}: 1 vendido por ${formatBRL(remessa.preco)}. No estande: ${vendida.saldo}.`,
  );
}

function iniciarConferencia(state: LivrariaState): LivrariaState {
  if (state.etapa !== 'venda') return state;
  if (state.estande.length === 0) {
    return avisar(state, 'O estande está vazio. Transfira livros antes de conferir.');
  }
  return avisar(
    { ...state, etapa: 'conferencia', contagem: {}, acerto: null, erro: null },
    'Conferência iniciada. O saldo do estande está escondido. Digite quantos livros voltaram.',
  );
}

function confirmarContagem(state: LivrariaState): LivrariaState {
  if (state.etapa !== 'conferencia') return state;
  const linhas: LinhaAcerto[] = [];
  for (const { id, nome, preco, saldo, vendidos } of state.estande) {
    const digitado = (state.contagem[id] ?? '').trim();
    const devolvidos = digitado === '' ? 0 : lerInteiro(digitado);
    if (devolvidos === null) {
      return recusar(state, campoContagem(id), 'Digite um número inteiro, sem letras nem vírgula.');
    }
    if (devolvidos > saldo) {
      // Sem dizer o saldo: a conferência continua às cegas.
      const texto = 'A contagem passa do que há no estande. Conte de novo.';
      return recusar(state, campoContagem(id), texto);
    }
    linhas.push({ id, nome, preco, vendidos, devolvidos, restantes: saldo - devolvidos });
  }

  const devolvidosDe = (filtro: (remessa: Remessa) => boolean) =>
    state.estande.reduce(
      (soma, remessa, i) => (filtro(remessa) ? soma + linhas[i].devolvidos : soma),
      0,
    );
  return avisar(
    {
      ...state,
      etapa: 'acerto',
      erro: null,
      deposito: state.deposito.map((titulo) => ({
        ...titulo,
        saldo: titulo.saldo + devolvidosDe((remessa) => remessa.tituloId === titulo.id),
      })),
      estande: state.estande.map((remessa, i) => ({ ...remessa, saldo: linhas[i].restantes })),
      acerto: { fechado: false, linhas },
    },
    `Contagem confirmada. ${exemplares(devolvidosDe(() => true))} de volta ao depósito. Total a cobrar: ${formatBRL(totalDoAcerto(linhas))}.`,
  );
}

function fecharAcerto(state: LivrariaState): LivrariaState {
  if (state.etapa !== 'acerto' || !state.acerto) return state;
  return avisar(
    {
      ...state,
      etapa: 'venda',
      // O vendido foi cobrado e não entra no próximo acerto; o que sobrou segue consignado.
      estande: state.estande
        .filter((remessa) => remessa.saldo > 0)
        .map((remessa) => ({ ...remessa, vendidos: 0 })),
      acerto: { ...state.acerto, fechado: true },
    },
    `Acerto fechado em ${formatBRL(totalDoAcerto(state.acerto.linhas))}.`,
  );
}

/** Regras do vislumbre da Livraria (T-12, CA-05). `reset` devolve o estado de fixtures.ts (CA-09). */
export function livrariaReducer(state: LivrariaState, action: LivrariaAction): LivrariaState {
  switch (action.type) {
    case 'digitarQuantidade':
      return {
        ...state,
        erro: erroDosOutros(state, campoQuantidade(action.titulo)),
        quantidades: { ...state.quantidades, [action.titulo]: action.valor },
      };
    case 'digitarContagem':
      return {
        ...state,
        erro: erroDosOutros(state, campoContagem(action.remessa)),
        contagem: { ...state.contagem, [action.remessa]: action.valor },
      };
    case 'transferir':
      return transferir(state, action.titulo);
    case 'vender':
      return vender(state, action.remessa);
    case 'iniciarConferencia':
      return iniciarConferencia(state);
    case 'confirmarContagem':
      return confirmarContagem(state);
    case 'fecharAcerto':
      return fecharAcerto(state);
    case 'reset':
      return INITIAL_LIVRARIA;
  }
}
