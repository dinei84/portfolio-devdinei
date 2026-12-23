import { describe, expect, it } from 'vitest';
import {
  audiobookReducer,
  concluido,
  decidir,
  emAndamento,
  formatarTempo,
  LIMIAR,
  type AudiobookAction,
  type AudiobookState,
} from './domain';
import { INITIAL_AUDIOBOOK } from './fixtures';

const usar = (acoes: readonly AudiobookAction[], inicio: AudiobookState = INITIAL_AUDIOBOOK) =>
  acoes.reduce(audiobookReducer, inicio);
const vezes = (n: number, acao: AudiobookAction) => Array.from({ length: n }, () => acao);
const ler = (n: number) => vezes(n, { type: 'lerEtapa' });
const passar = (n: number) => vezes(n, { type: 'passarSegundo' });
const ALTERNAR: AudiobookAction = { type: 'alternarPlayer' };
const COMECO: AudiobookAction[] = [{ type: 'escolher' }, { type: 'iniciar' }];

const iniciado = usar(COMECO);
const completo = usar(ler(6), iniciado);
/** Etapas feitas e decisões de um capítulo, ex.: "extracao 12 próxima etapa". */
const cadeia = (state: AudiobookState, indice: number) =>
  state.capitulos[indice].leituras.map((l) => `${l.etapa} ${l.confianca} ${l.decisao}`);
const prontos = (state: AudiobookState) => state.capitulos.filter(concluido).length;

describe('critérios da T-13 (CA-06)', () => {
  it('texto nativo: a extração alcança o limiar e o capítulo para nela', () => {
    const state = usar(ler(1), iniciado);
    expect(cadeia(state, 0)).toEqual(['extracao 98 aceitar']);
    expect(cadeia(completo, 0)).toEqual(['extracao 98 aceitar']);
  });

  it('extração abaixo do limiar: o OCR é a próxima etapa', () => {
    const extraido = usar(ler(2), iniciado);
    expect(cadeia(extraido, 1)).toEqual(['extracao 12 próxima etapa']);
    expect(extraido.mensagem).toBe(
      'Capítulo 2, Extração: 12% de confiança, abaixo do limiar. Próxima etapa: OCR.',
    );
    expect(emAndamento(extraido)?.id).toBe('relogio');
    expect(cadeia(usar(ler(1), extraido), 1)).toEqual([
      'extracao 12 próxima etapa',
      'ocr 93 aceitar',
    ]);
  });

  it('OCR também abaixo do limiar: a API paga é o último recurso, com aviso de custo', () => {
    const lido = usar(ler(5), iniciado);
    expect(cadeia(lido, 2)).toEqual(['extracao 5 próxima etapa', 'ocr 54 próxima etapa']);
    expect(lido.mensagem).toBe(
      'Capítulo 3, OCR: 54% de confiança, abaixo do limiar. Próxima etapa: API paga, último recurso, com custo.',
    );
    expect(cadeia(completo, 2).at(-1)).toBe('api 96 aceitar');
  });

  it('só o capítulo ruim chega à API paga', () => {
    const naApi = completo.capitulos.filter((c) => c.leituras.some((l) => l.etapa === 'api'));
    expect(naApi.map((c) => c.qualidade)).toEqual(['Escaneado ruim']);
  });

  it('os capítulos são concluídos um a um, na ordem da fila', () => {
    let state = iniciado;
    const contagem = [prontos(state)];
    for (const acao of ler(6)) {
      state = audiobookReducer(state, acao);
      contagem.push(prontos(state));
      // Quem está mais atrás na fila não começa antes.
      const atual = state.capitulos.findIndex((c) => !concluido(c));
      if (atual >= 0) {
        expect(state.capitulos.slice(atual + 1).every((c) => c.leituras.length === 0)).toBe(true);
      }
    }
    expect(contagem).toEqual([0, 1, 1, 2, 2, 2, 3]);
    expect(emAndamento(state)).toBeUndefined();
    expect(state.mensagem).toMatch(/3 de 3 capítulos concluídos\.$/);
  });

  it('o player avança o tempo do capítulo e para no fim', () => {
    const andando = usar([ALTERNAR, ...passar(30)], completo);
    expect(andando.player).toEqual({ capitulo: 'chegada', tempo: 30, andando: true });
    const fim = usar(passar(200), andando);
    expect(fim.player).toEqual({ capitulo: 'chegada', tempo: 90, andando: false });
    expect(fim.mensagem).toBe('Capítulo 1 chegou ao fim.');
    expect(usar([ALTERNAR], fim).player).toMatchObject({ tempo: 0, andando: true });
  });
});

describe('limiar', () => {
  it('aceita a partir do limiar, e um ponto abaixo vai para a próxima etapa', () => {
    for (const etapa of ['extracao', 'ocr'] as const) {
      expect(decidir(etapa, LIMIAR)).toBe('aceitar');
      expect(decidir(etapa, LIMIAR - 1)).toBe('próxima etapa');
    }
  });

  it('depois da API paga não há outra etapa: a cadeia sempre termina', () => {
    expect(decidir('api', 0)).toBe('aceitar');
  });
});

describe('início da conversão', () => {
  it('não inicia sem escolher o PDF', () => {
    const state = usar([{ type: 'iniciar' }]);
    expect(state.iniciado).toBe(false);
    expect(state.mensagem).toBe('Escolha o PDF de exemplo antes de iniciar.');
  });

  it('antes de iniciar não há leitura em andamento', () => {
    const escolhido = usar([{ type: 'escolher' }]);
    expect(emAndamento(escolhido)).toBeUndefined();
    expect(usar(ler(1), escolhido)).toBe(escolhido);
  });

  it('iniciar de novo não refaz nada, durante nem depois da conversão', () => {
    for (const state of [usar(ler(2), iniciado), completo]) {
      const depois = usar([{ type: 'iniciar' }], state);
      expect(depois.capitulos).toBe(state.capitulos);
      expect(depois.avisos).toBe(state.avisos + 1);
    }
    expect(usar(ler(1), completo)).toBe(completo);
  });
});

describe('player', () => {
  it('fica vazio até o primeiro capítulo; os seguintes não tomam o lugar dele', () => {
    expect(usar([ALTERNAR, ...passar(1)], iniciado)).toBe(iniciado);
    const primeiro = usar([...ler(1), ALTERNAR, ...passar(5)], iniciado);
    expect(primeiro.player).toEqual({ capitulo: 'chegada', tempo: 5, andando: true });
    expect(usar(ler(5), primeiro).player).toBe(primeiro.player);
  });

  it('pausado, o tempo não passa; continuar segue de onde parou', () => {
    const pausado = usar([ALTERNAR, ...passar(30), ALTERNAR], completo);
    expect(pausado.mensagem).toBe('Player pausado em 0:30.');
    expect(usar(passar(5), pausado)).toBe(pausado);
    expect(usar([ALTERNAR, ...passar(1)], pausado).player.tempo).toBe(31);
  });

  it('trocar de capítulo começa do zero, parado; só um capítulo concluído entra', () => {
    const andando = usar([ALTERNAR, ...passar(30)], completo);
    const trocado = usar([{ type: 'porNoPlayer', capitulo: 'trem' }], andando);
    expect(trocado.player).toEqual({ capitulo: 'trem', tempo: 0, andando: false });
    const cedo = usar(ler(1), iniciado);
    expect(usar([{ type: 'porNoPlayer', capitulo: 'trem' }], cedo)).toBe(cedo);
    // O que já está no player não volta ao começo.
    const mesmo = usar([{ type: 'porNoPlayer', capitulo: 'chegada' }], andando);
    expect(mesmo.player).toBe(andando.player);
  });

  it('não avisa a cada segundo', () => {
    const andando = usar([ALTERNAR], completo);
    expect(usar(passar(50), andando).avisos).toBe(andando.avisos);
  });

  it.each([
    [0, '0:00'],
    [9, '0:09'],
    [75, '1:15'],
    [120, '2:00'],
  ])('mostra %i segundos como %s', (segundos, texto) => {
    expect(formatarTempo(segundos)).toBe(texto);
  });
});

describe('avisos e estado inicial', () => {
  it('cada tentativa conta como um aviso novo, mesmo com o texto repetido', () => {
    const repetir = (acao: AudiobookAction, inicio: AudiobookState) => {
      const um = usar([acao], inicio);
      const dois = usar([acao], um);
      expect(dois.mensagem).toBe(um.mensagem);
      expect(dois.avisos).toBe(um.avisos + 1);
    };
    repetir({ type: 'iniciar' }, INITIAL_AUDIOBOOK);
    repetir({ type: 'escolher' }, iniciado);
    repetir({ type: 'iniciar' }, iniciado);
    repetir({ type: 'iniciar' }, completo);
    repetir({ type: 'porNoPlayer', capitulo: 'chegada' }, completo);
  });

  it('Reiniciar devolve o estado inicial, sem mudar os dados de exemplo (CA-09)', () => {
    const copia = structuredClone(INITIAL_AUDIOBOOK);
    const state = usar([...COMECO, ...ler(6), ALTERNAR, ...passar(3)]);
    expect(INITIAL_AUDIOBOOK).toEqual(copia);
    expect(audiobookReducer(state, { type: 'reset' })).toBe(INITIAL_AUDIOBOOK);
  });
});
