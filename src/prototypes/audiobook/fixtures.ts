import type { AudiobookState } from './domain';

/** Nome do PDF de exemplo. É só um texto: não existe arquivo nem envio. */
export const PDF = 'Histórias da Estação Velha.pdf';

/**
 * Estado inicial, com um PDF fictício. A qualidade de cada capítulo é diferente, para cada um parar
 * numa etapa da cadeia. As confianças e as durações são inventadas para a simulação.
 */
export const INITIAL_AUDIOBOOK: AudiobookState = {
  escolhido: false,
  iniciado: false,
  capitulos: [
    {
      id: 'chegada',
      nome: 'Capítulo 1',
      titulo: 'A chegada',
      qualidade: 'Texto nativo',
      duracao: 90,
      confianca: { extracao: 98, ocr: 95, api: 97 },
      leituras: [],
    },
    {
      id: 'relogio',
      nome: 'Capítulo 2',
      titulo: 'O relógio parado',
      qualidade: 'Escaneado nítido',
      duracao: 120,
      confianca: { extracao: 12, ocr: 93, api: 97 },
      leituras: [],
    },
    {
      id: 'trem',
      nome: 'Capítulo 3',
      titulo: 'O último trem',
      qualidade: 'Escaneado ruim',
      duracao: 75,
      confianca: { extracao: 5, ocr: 54, api: 96 },
      leituras: [],
    },
  ],
  player: { capitulo: null, tempo: 0, andando: false },
  mensagem: '',
  avisos: 0,
};
