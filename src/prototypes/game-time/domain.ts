import { INITIAL_GAME_TIME } from './fixtures';

export type Visao = 'pai' | 'filho';
export type Campo = 'nome' | 'valor' | 'peso';

export interface Tarefa {
  id: number;
  nome: string;
  /** Minutos inteiros. */
  valor: number;
  /** Número inteiro que multiplica o valor. */
  peso: number;
  concluida: boolean;
}

export interface GameTimeState {
  visao: Visao;
  /** Minutos inteiros. */
  saldo: number;
  /** A mais nova vem primeiro. */
  tarefas: readonly Tarefa[];
  /** O que está digitado no formulário. */
  rascunho: Readonly<Record<Campo, string>>;
  erro: { campo: Campo; texto: string } | null;
  /** O que acabou de acontecer, lido pelo leitor de tela. */
  mensagem: string;
  /** Quantos avisos já saíram. Muda até quando o texto se repete, para ele ser lido de novo. */
  avisos: number;
}

export type GameTimeAction =
  | { type: 'verComo'; visao: Visao }
  | { type: 'digitar'; campo: Campo; valor: string }
  | { type: 'criar' }
  | { type: 'concluir'; id: number }
  | { type: 'reset' };

export const PESO_PADRAO = 1;
export const VALOR_MAXIMO = 240;
export const PESO_MAXIMO = 5;

/** Ganho = valor × peso. Os dois são inteiros, então o saldo nunca tem fração de minuto. */
export const ganho = ({ valor, peso }: Pick<Tarefa, 'valor' | 'peso'>): number => valor * peso;

/** 95 vira "1 h 35 min". */
export const formatarHoras = (minutos: number): string =>
  `${Math.floor(minutos / 60)} h ${minutos % 60} min`;

/** Inteiro de 1 até o máximo, ou `null`. */
const lerInteiro = (texto: string, maximo: number): number | null => {
  const numero = /^\d+$/.test(texto) ? Number(texto) : 0;
  return numero >= 1 && numero <= maximo ? numero : null;
};

const avisar = (state: GameTimeState, mensagem: string): GameTimeState => ({
  ...state,
  mensagem,
  avisos: state.avisos + 1,
});
const recusar = (state: GameTimeState, campo: Campo, texto: string): GameTimeState => ({
  ...avisar(state, texto),
  erro: { campo, texto },
});

function verComo(state: GameTimeState, visao: Visao): GameTimeState {
  if (visao === state.visao) return avisar(state, `A visão do ${visao} já está aberta.`);
  return avisar(
    { ...state, visao, erro: null },
    visao === 'filho'
      ? 'Visão do filho. Criar tarefa saiu da tela.'
      : 'Visão do pai. Criar tarefa voltou à tela.',
  );
}

function criar(state: GameTimeState): GameTimeState {
  // A tela do filho não tem o formulário; a regra vale aqui também.
  if (state.visao !== 'pai') return avisar(state, 'Só o pai cria tarefas.');

  const nome = state.rascunho.nome.trim();
  if (!nome) return recusar(state, 'nome', 'Dê um nome à tarefa.');
  const valor = lerInteiro(state.rascunho.valor.trim(), VALOR_MAXIMO);
  if (valor === null) {
    return recusar(state, 'valor', `Valor: minutos inteiros, de 1 a ${VALOR_MAXIMO}.`);
  }
  const peso = lerInteiro(state.rascunho.peso.trim() || String(PESO_PADRAO), PESO_MAXIMO);
  if (peso === null) {
    return recusar(state, 'peso', `Peso: número inteiro, de 1 a ${PESO_MAXIMO}.`);
  }

  const id = Math.max(0, ...state.tarefas.map((tarefa) => tarefa.id)) + 1;
  const tarefa: Tarefa = { id, nome, valor, peso, concluida: false };
  return avisar(
    {
      ...state,
      tarefas: [tarefa, ...state.tarefas],
      rascunho: INITIAL_GAME_TIME.rascunho,
      erro: null,
    },
    `Tarefa criada: ${nome}. Vale ${ganho(tarefa)} minutos.`,
  );
}

function concluir(state: GameTimeState, id: number): GameTimeState {
  const tarefa = state.tarefas.find((opcao) => opcao.id === id);
  if (!tarefa) return state;
  if (tarefa.concluida) return avisar(state, `${tarefa.nome}: tarefa já concluída.`);
  const saldo = state.saldo + ganho(tarefa);
  return avisar(
    {
      ...state,
      saldo,
      tarefas: state.tarefas.map((opcao) =>
        opcao.id === id ? { ...opcao, concluida: true } : opcao,
      ),
    },
    `${tarefa.nome}: tarefa concluída, mais ${ganho(tarefa)} minutos. Saldo: ${saldo} minutos.`,
  );
}

/** Regras do vislumbre do Game Time (T-14, CA-07). `reset` devolve o estado de fixtures.ts (CA-09). */
export function gameTimeReducer(state: GameTimeState, action: GameTimeAction): GameTimeState {
  switch (action.type) {
    case 'verComo':
      return verComo(state, action.visao);
    case 'digitar':
      return {
        ...state,
        rascunho: { ...state.rascunho, [action.campo]: action.valor },
        // Digitar num campo tira só o erro dele.
        erro: state.erro?.campo === action.campo ? null : state.erro,
      };
    case 'criar':
      return criar(state);
    case 'concluir':
      return concluir(state, action.id);
    case 'reset':
      return INITIAL_GAME_TIME;
  }
}
