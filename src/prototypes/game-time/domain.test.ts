import { describe, expect, it } from 'vitest';
import {
  formatarHoras,
  gameTimeReducer,
  ganho,
  PESO_MAXIMO,
  VALOR_MAXIMO,
  type Campo,
  type GameTimeAction,
  type GameTimeState,
} from './domain';
import { INITIAL_GAME_TIME } from './fixtures';

const usar = (acoes: readonly GameTimeAction[], inicio: GameTimeState = INITIAL_GAME_TIME) =>
  acoes.reduce(gameTimeReducer, inicio);
const digitar = (campos: Partial<Record<Campo, string>>): GameTimeAction[] =>
  Object.entries(campos).map(([campo, valor]) => ({
    type: 'digitar',
    campo: campo as Campo,
    valor,
  }));
const criar = (nome: string, valor: string, peso: string, inicio?: GameTimeState) =>
  usar([...digitar({ nome, valor, peso }), { type: 'criar' }], inicio);
const concluir = (state: GameTimeState, id = state.tarefas[0].id) =>
  usar([{ type: 'concluir', id }], state);

describe('critérios da T-14 (CA-07)', () => {
  it('tarefa de 30 minutos com peso 1: ao concluir, o saldo sobe 30 minutos', () => {
    const criada = criar('Regar as plantas', '30', '1');
    expect(criada.tarefas[0]).toEqual({
      id: 4,
      nome: 'Regar as plantas',
      valor: 30,
      peso: 1,
      concluida: false,
    });
    expect(criada.saldo).toBe(INITIAL_GAME_TIME.saldo); // criar não mexe no saldo
    const concluida = concluir(criada);
    expect(concluida.saldo).toBe(INITIAL_GAME_TIME.saldo + 30);
    expect(concluida.tarefas[0].concluida).toBe(true);
    expect(concluida.tarefas.slice(1)).toEqual(criada.tarefas.slice(1));
  });

  it('o peso multiplica o valor, e sem peso vale o padrão, 1', () => {
    expect(ganho({ valor: 30, peso: 2 })).toBe(60);
    expect(concluir(criar('A', '25', '3')).saldo).toBe(INITIAL_GAME_TIME.saldo + 75);
    const semPeso = criar('B', '30', ' ');
    expect(semPeso.tarefas[0].peso).toBe(1);
    expect(concluir(semPeso).saldo).toBe(INITIAL_GAME_TIME.saldo + 30);
  });

  it('o filho conclui, mas não cria, nem com o formulário já preenchido', () => {
    const filho = usar([
      ...digitar({ nome: 'Dormir tarde', valor: '240', peso: '5' }),
      { type: 'verComo', visao: 'filho' },
    ]);
    const tentou = usar([{ type: 'criar' }], filho);
    expect(tentou.tarefas).toBe(filho.tarefas);
    expect(tentou.mensagem).toBe('Só o pai cria tarefas.');
    expect(concluir(filho).saldo).toBe(INITIAL_GAME_TIME.saldo + 40);
  });
});

describe('regras do Game Time', () => {
  it('concluir de novo não soma outra vez, e avisa a cada tentativa', () => {
    const uma = concluir(INITIAL_GAME_TIME);
    const duas = concluir(uma);
    expect(duas.saldo).toBe(uma.saldo);
    expect(duas.mensagem).toBe('Ler um capítulo do livro: tarefa já concluída.');
    expect(concluir(duas).avisos).toBe(duas.avisos + 1);
  });

  it.each([
    ['sem nome', '  ', '30', '1', 'nome'],
    ['valor vazio', 'A', '', '1', 'valor'],
    ['valor zero', 'A', '0', '1', 'valor'],
    ['valor negativo', 'A', '-5', '1', 'valor'],
    ['valor com vírgula', 'A', '1,5', '1', 'valor'],
    ['valor em notação científica', 'A', '1e2', '1', 'valor'],
    ['valor acima do máximo', 'A', String(VALOR_MAXIMO + 1), '1', 'valor'],
    ['peso zero', 'A', '30', '0', 'peso'],
    ['peso com ponto', 'A', '30', '1.5', 'peso'],
    ['peso acima do máximo', 'A', '30', String(PESO_MAXIMO + 1), 'peso'],
  ])('recusa %s, sem criar nem perder o que foi digitado', (_, nome, valor, peso, campo) => {
    const state = criar(nome, valor, peso);
    expect(state.erro?.campo).toBe(campo);
    expect(state.mensagem).toBe(state.erro?.texto);
    expect(state.tarefas).toBe(INITIAL_GAME_TIME.tarefas);
    expect(state.rascunho).toEqual({ nome, valor, peso });
  });

  it('aceita os limites, que são os mesmos do texto de erro', () => {
    expect(criar('A', String(VALOR_MAXIMO), String(PESO_MAXIMO)).tarefas).toHaveLength(4);
    expect(criar('A', '1', '1').tarefas).toHaveLength(4);
    expect(criar('A', '0', '1').erro?.texto).toContain(`de 1 a ${VALOR_MAXIMO}.`);
    expect(criar('A', '1', '0').erro?.texto).toContain(`de 1 a ${PESO_MAXIMO}.`);
  });

  it('digitar tira só o erro do próprio campo; trocar de visão tira o erro e guarda o texto', () => {
    const erro = criar('A', '0', '1');
    expect(usar(digitar({ nome: 'AB' }), erro).erro).toBe(erro.erro);
    expect(usar(digitar({ valor: '3' }), erro).erro).toBeNull();
    const voltou = usar(
      [
        { type: 'verComo', visao: 'filho' },
        { type: 'verComo', visao: 'pai' },
      ],
      erro,
    );
    expect(voltou.erro).toBeNull();
    expect(voltou.rascunho).toEqual(erro.rascunho);
  });

  it('cada tarefa criada tem um id próprio, entra no começo e limpa o formulário', () => {
    const state = criar('B', '5', '1', criar('A', '5', '1'));
    expect(state.tarefas.map((tarefa) => tarefa.id)).toEqual([5, 4, 3, 2, 1]);
    expect(state.rascunho).toEqual(INITIAL_GAME_TIME.rascunho);
  });

  it('mostra os minutos em horas', () => {
    expect([0, 45, 60, 95, 1315].map(formatarHoras)).toEqual([
      '0 h 0 min',
      '0 h 45 min',
      '1 h 0 min',
      '1 h 35 min',
      '21 h 55 min',
    ]);
  });

  it('reset devolve o estado inicial (CA-09)', () => {
    const usado = usar([{ type: 'verComo', visao: 'filho' }], concluir(criar('A', '5', '1')));
    expect(usar([{ type: 'reset' }], usado)).toBe(INITIAL_GAME_TIME);
  });
});
