import { describe, expect, it } from 'vitest';
import {
  classificar,
  compararPalpite,
  criarEstadoInicial,
  criarReducer,
  mascara,
  pontosDoAcerto,
  pontosDoDesenhista,
  punicaoPorDemora,
  type Acao,
  type Estado,
} from './domain';
import { cronometrar } from './drawing';
import { DESENHOS } from './drawings';
import { ACERVO, JOGADORES } from './fixtures';

const reducer = criarReducer(ACERVO);
const rodar = (estado: Estado, ...acoes: Acao[]) => acoes.reduce(reducer, estado);
const inicial = criarEstadoInicial(JOGADORES);
const eu = 'visitante';

/** Passa `segundos` em passos de 200 ms, como o relógio da tela. */
function esperar(estado: Estado, segundos: number, tinta = 5000): Estado {
  for (let i = 0; i < segundos * 5; i++)
    estado = reducer(estado, { type: 'tempo', ms: 200, tinta });
  return estado;
}
const desenhando = rodar(
  inicial,
  { type: 'comecar' },
  { type: 'marcar', jogador: eu, indice: 1 },
  { type: 'escolher', jogador: eu },
);

describe('regras do Rabisco', () => {
  it('o acerto vale mais cedo do que tarde, e quem desenha ganha até metade', () => {
    expect(pontosDoAcerto(200, 60_000, 60_000)).toBe(200);
    expect(pontosDoAcerto(200, 30_000, 60_000)).toBe(150);
    expect(pontosDoAcerto(200, 0, 60_000)).toBe(100);
    expect(pontosDoDesenhista(200, 3, 3)).toBe(100);
    expect(pontosDoDesenhista(200, 1, 3)).toBe(33);
  });

  it('demorar a começar custa 10 pontos e mais 10 a cada 5 segundos, até 50', () => {
    expect([-1, 0, 4999, 5000, 60_000].map(punicaoPorDemora)).toEqual([0, 10, 10, 20, 50]);
  });

  it.each([
    ['GUARDA CHUVA', 'guarda-chuva', 'certo'],
    ['cafe da manha', 'café da manhã', 'certo'],
    ['elefnate', 'elefante', 'quase'],
    ['gatinho', 'gato', 'quase'],
    ['lavar', 'máquina de lavar', 'quase'],
    ['girafa', 'gato', 'errado'],
  ])('palpite "%s" para "%s": %s', (palpite, palavra, resultado) => {
    expect(compararPalpite(palpite, palavra)).toBe(resultado);
  });

  it('a máscara preserva espaços e hífens; empatados dividem a posição', () => {
    expect(mascara('pé-de-moleque frito')).toBe('__-__-_______ _____');
    const colocados = classificar([
      { id: 'a', nome: 'Ana', pontos: 50 },
      { id: 'b', nome: 'Beto', pontos: 90 },
      { id: 'c', nome: 'Caio', pontos: 50 },
    ]);
    expect(colocados.map(({ id, posicao }) => [id, posicao])).toEqual([
      ['b', 1],
      ['a', 2],
      ['c', 2],
    ]);
  });
});

describe('dados do protótipo', () => {
  it('nenhum chute dos parentes entrega a palavra, e toda palavra deles tem desenho', () => {
    for (const { texto, chutes } of [...ACERVO.doVisitante, ...ACERVO.dosParentes]) {
      for (const chute of chutes) expect(compararPalpite(chute, texto), chute).toBe('errado');
    }
    for (const { texto } of ACERVO.dosParentes) {
      const passos = cronometrar(DESENHOS[texto]);
      expect(passos.length).toBeGreaterThan(20);
      const fora = passos.some(({ op }) =>
        op.slice(-2).some((v) => Number(v) < 0 || Number(v) > 1000),
      );
      expect(fora, texto).toBe(false);
    }
  });
});

describe('andamento da partida', () => {
  it('sem confirmar, vale a palavra marcada quando a escolha acaba', () => {
    const marcada = rodar(inicial, { type: 'comecar' }, { type: 'marcar', jogador: eu, indice: 2 });
    const depois = esperar(marcada, 30.2);
    expect(depois.fase).toBe('desenho');
    expect(depois.palavra).toBe(marcada.opcoes[2]);
  });

  it('sem traço ninguém palpita, e a vez termina com a multa máxima', () => {
    const fim = esperar(desenhando, 60, 0);
    expect(fim.fase).toBe('revelacao');
    expect(fim.conversa).toEqual([]);
    expect(fim.pontosDaVez).toEqual({ [eu]: -50 });
  });

  it('com desenho na folha, os três acertam, e a vez acaba antes do tempo', () => {
    let estado = esperar(rodar(desenhando, { type: 'primeiroTraco' }), 34.4);
    expect(estado.fase).toBe('revelacao');
    expect(estado.acertaram).toHaveLength(3);
    expect(estado.pontosDaVez[eu]).toBe(100);
    // O "quase" ficou só com quem palpitou.
    expect(estado.conversa.filter(({ tipo }) => tipo === 'palpite')).toHaveLength(3);
    estado = reducer(estado, { type: 'continuar' });
    expect([estado.fase, estado.desenhista]).toEqual(['escolha', 'bia']);
  });

  it('quem desenha não palpita, e quem acertou não pontua duas vezes', () => {
    const texto = desenhando.palavra?.texto ?? '';
    expect(reducer(desenhando, { type: 'palpite', jogador: eu, texto })).toBe(desenhando);
    const acertou = reducer(desenhando, { type: 'palpite', jogador: 'bia', texto });
    expect(acertou.pontosDaVez).toEqual({ bia: 200 });
    expect(reducer(acertou, { type: 'palpite', jogador: 'bia', texto })).toBe(acertou);
  });

  it('todos desenham uma vez, sem repetir palavra, e a partida chega ao pódio', () => {
    let estado = reducer(inicial, { type: 'comecar' });
    const desenhistas = new Set<string>();
    for (let i = 0; i < 2000 && estado.fase !== 'fim'; i++) {
      desenhistas.add(estado.desenhista);
      estado = reducer(estado, { type: 'primeiroTraco' });
      estado = reducer(estado, { type: 'tempo', ms: 200, tinta: 5000 });
    }
    expect(estado.fase).toBe('fim');
    expect(desenhistas.size).toBe(4);
    expect(new Set(estado.usadas).size).toBe(4);
    expect(reducer(estado, { type: 'reset' })).toEqual(inicial);
  });
});
