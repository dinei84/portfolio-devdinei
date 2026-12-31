import { describe, expect, it } from 'vitest';
import {
  contarVozes,
  duracaoTrecho,
  estimarCusto,
  formatarTempo,
  formatarUSD,
  inicioDoTrecho,
  livroAberto,
  localizar,
  posicaoNoLivro,
  TETO_MICROS,
  vozPremium,
  type AudiobookAction,
  type AudiobookState,
  type Livro,
} from './domain';
import { audiobookReducer, INICIAL } from './fixtures';

const usar = (acoes: readonly AudiobookAction[], inicio: AudiobookState = INICIAL) =>
  acoes.reduce(audiobookReducer, inicio);
const ciclos = (n: number) =>
  Array.from({ length: n }, (): AudiobookAction => ({ type: 'cicloWorker' }));
const achar = (state: AudiobookState, titulo: string): Livro => {
  const livro = state.livros.find((item) => item.titulo.startsWith(titulo));
  if (!livro) throw new Error(`Sem livro ${titulo}`);
  return livro;
};
const aberto = (state: AudiobookState): Livro => {
  const livro = livroAberto(state);
  if (!livro) throw new Error('Nenhum livro aberto');
  return livro;
};
const enviarNaFrente = (arquivoId: string, ia = false) => {
  const enviado = usar([
    { type: 'escolherArquivo', arquivoId },
    ...(ia ? [{ type: 'alternarNormalizar' } as const] : []),
    { type: 'enviar' },
  ]);
  return usar([{ type: 'priorizar', livroId: aberto(enviado).id }], enviado);
};

describe('fila e worker', () => {
  it('priorizar pausa o livro atual sem perder trechos, e ele continua depois', () => {
    const antes = enviarNaFrente('apostila');
    const prontos = achar(antes, 'O Cortiço').prontos;
    const depois = usar(ciclos(1), antes);
    expect(aberto(depois).status).toBe('extracting');
    expect(achar(depois, 'O Cortiço')).toMatchObject({ status: 'paused', prontos });
    const fim = usar(ciclos(80), depois);
    expect(aberto(fim).status).toBe('ready');
    expect(achar(fim, 'O Cortiço').status).toBe('ready');
  });

  it('sem prioridade, o livro enviado espera a vez', () => {
    const state = usar([
      { type: 'escolherArquivo', arquivoId: 'apostila' },
      { type: 'enviar' },
      ...ciclos(2),
    ]);
    expect(aberto(state).status).toBe('uploaded');
    expect(achar(state, 'O Cortiço').status).toBe('synthesizing');
  });
});

describe('leitura e custo', () => {
  it('PDF sem texto passa pelo OCR; sem custo, segue direto para a síntese', () => {
    const lendo = usar(ciclos(4), enviarNaFrente('apostila'));
    expect(aberto(lendo)).toMatchObject({ status: 'extracting', leitor: 'tesseract' });
    const lido = usar(ciclos(3), lendo);
    expect(aberto(lido)).toMatchObject({ status: 'synthesizing', custo: { total: 0 } });
  });

  it('livro com custo para e só é sintetizado depois da confirmação', () => {
    const parado = usar(ciclos(12), enviarNaFrente('esau'));
    const livro = aberto(parado);
    expect(livro).toMatchObject({ status: 'pending_confirmation', leitor: 'pymupdf', prontos: 0 });
    expect(livro.custo?.total).toBe(34 * 14_700);
    const pronto = usar([{ type: 'confirmarCusto', livroId: livro.id }, ...ciclos(80)], parado);
    expect(aberto(pronto).status).toBe('ready');
    expect(contarVozes(aberto(pronto))).toEqual({ premium: 34, local: 342 });
  });

  it('a melhoria com IA entra na estimativa, mesmo sem voz paga', () => {
    const state = usar(ciclos(7), enviarNaFrente('apostila', true));
    expect(aberto(state)).toMatchObject({
      status: 'pending_confirmation',
      custo: { total: 60 * 1_200, premium: 0 },
    });
  });

  it('acima do teto, o livro inteiro fica na voz local', () => {
    const state = usar(ciclos(40), enviarNaFrente('maias'));
    const livro = aberto(state);
    expect(estimarCusto(livro).total).toBeGreaterThan(TETO_MICROS);
    expect(livro).toMatchObject({ status: 'ready', degradado: true });
    expect(contarVozes(livro).premium).toBe(0);
  });

  it('livro em processamento não pode ser deletado', () => {
    const { id } = achar(INICIAL, 'O Cortiço');
    const state = usar([{ type: 'pedirDeletar', livroId: id }, { type: 'deletar' }]);
    expect(state.dialogo?.tipo).toBe('alerta');
    expect(achar(state, 'O Cortiço').id).toBe(id);
  });
});

describe('player', () => {
  it('localizar é o inverso do início do trecho e não sai da faixa', () => {
    expect(localizar(inicioDoTrecho(5), 20)).toEqual({ trecho: 5, ms: 0 });
    expect(localizar(-10, 20)).toEqual({ trecho: 0, ms: 0 });
    expect(localizar(9e9, 20)).toEqual({ trecho: 19, ms: duracaoTrecho(19) });
  });

  it('o tempo anda conforme a velocidade e atravessa para o próximo trecho', () => {
    const antes = INICIAL.player ? posicaoNoLivro(INICIAL.player) : 0;
    const state = usar([
      { type: 'mudarVelocidade', velocidade: 1.5 },
      { type: 'alternarPlay' },
      { type: 'relogio', ms: 40_000 },
    ]);
    expect(state.player && posicaoNoLivro(state.player)).toBe(antes + 60_000);
    expect(state.player?.trecho).toBe(32);
  });

  it('"Anterior" reinicia o trecho depois de 3 s e só então volta', () => {
    const uma = usar([{ type: 'anterior' }]);
    expect(uma.player).toMatchObject({ trecho: 31, ms: 0 });
    expect(usar([{ type: 'anterior' }], uma).player?.trecho).toBe(30);
  });

  it('reabrir um livro oferece retomar da posição salva', () => {
    const { id } = achar(INICIAL, 'O Alienista');
    const outro = achar(INICIAL, 'A Cartomante').id;
    const state = usar([
      { type: 'tocarCapitulo', indice: 4 },
      { type: 'relogio', ms: 5_000 },
      { type: 'abrirLivro', livroId: outro },
      { type: 'abrirLivro', livroId: id },
    ]);
    expect(state.player).toMatchObject({ trecho: null, retomar: { trecho: 33, ms: 5_000 } });
    expect(usar([{ type: 'retomar' }], state).player).toMatchObject({ trecho: 33, ms: 5_000 });
  });

  it('no fim do que está pronto, espera o próximo trecho e segue sozinho', () => {
    const { id, prontos } = achar(INICIAL, 'O Cortiço');
    const esperando = usar([
      { type: 'abrirLivro', livroId: id },
      { type: 'buscar', ms: inicioDoTrecho(prontos) - 100 },
      { type: 'relogio', ms: 500 },
    ]);
    expect(esperando.player).toMatchObject({ esperando: true, tocando: false });
    expect(usar(ciclos(1), esperando).player).toMatchObject({ trecho: prontos, tocando: true });
  });

  it('id desconhecido vira erro, e reiniciar volta ao começo', () => {
    const state = usar([{ type: 'digitarId', texto: 'xyz' }, { type: 'abrirPorId' }]);
    expect(state).toMatchObject({ player: null, naoEncontrado: 'xyz' });
    expect(usar([{ type: 'reset' }], state)).toBe(INICIAL);
  });
});

it('formata tempo e dólar', () => {
  expect(formatarTempo(65_900)).toBe('1:05');
  expect(formatarTempo(3_661_000)).toBe('1:01:01');
  expect(formatarUSD(499_800)).toBe('US$ 0,50');
  expect(formatarUSD(3_469_200)).toBe('US$ 3,47');
  expect(vozPremium(achar(INICIAL, 'O Alienista'), 31)).toBe(true);
});
