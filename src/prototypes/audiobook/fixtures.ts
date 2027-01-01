import {
  criarReducer,
  estimarCusto,
  totalTrechos,
  type AudiobookState,
  type Capitulo,
  type Livro,
  type PdfExemplo,
} from './domain';

/** Só obras em domínio público ou inventadas. Quantidades de trechos são fictícias. */
const capitulos = (...itens: [string, number][]): Capitulo[] =>
  itens.map(([titulo, trechos]) => ({ titulo, trechos }));

/** PDF sem sumário: o app cria blocos de dez páginas chamados "Parte N". */
const partes = (quantas: number, trechos: number): Capitulo[] =>
  Array.from({ length: quantas }, (_, i) => ({ titulo: `Parte ${i + 1}`, trechos }));

const O_ALIENISTA = capitulos(
  ['De como Itaguaí ganhou uma casa de orates', 9],
  ['Torrente de loucos', 8],
  ['Deus sabe o que faz!', 6],
  ['Uma teoria nova', 10],
  ['O terror', 12],
  ['A rebelião', 13],
  ['O inesperado', 7],
  ['As angústias do boticário', 5],
  ['Dois lindos casos', 6],
  ['A restauração', 5],
  ['O assombro de Itaguaí', 5],
  ['O final do § 4º', 6],
  ['Plus ultra!', 4],
);

export const PDFS: readonly PdfExemplo[] = [
  {
    id: 'esau',
    arquivo: 'Esaú e Jacó.pdf',
    descricao: 'Texto selecionável, com alguns diálogos',
    temTexto: true,
    capitulos: partes(8, 47),
    trechosExpressivos: 34,
  },
  {
    id: 'apostila',
    arquivo: 'Apostila de marcenaria (escaneada).pdf',
    descricao: 'Páginas em imagem, sem texto para copiar',
    temTexto: false,
    capitulos: partes(5, 12),
    trechosExpressivos: 0,
  },
  {
    id: 'maias',
    arquivo: 'Os Maias.pdf',
    descricao: 'Livro longo, com muitos diálogos',
    temTexto: true,
    capitulos: partes(18, 88),
    trechosExpressivos: 236,
  },
];

export const IDIOMAS: readonly [string, string][] = [
  ['', 'Automático'],
  ['en', 'Inglês'],
  ['es', 'Espanhol'],
  ['fr', 'Francês'],
  ['hi', 'Hindi'],
  ['it', 'Italiano'],
  ['pt', 'Português'],
  ['ja', 'Japonês'],
  ['zh-cn', 'Chinês (simplificado)'],
  ['zh-tw', 'Chinês (tradicional)'],
];

const VOZES_CHINES = [
  'zf_xiaoxiao',
  'zf_xiaobei',
  'zf_xiaoni',
  'zf_xiaoyi',
  'zm_yunjian',
  'zm_yunxi',
  'zm_yunxia',
  'zm_yunyang',
];

/** Catálogo do app. A primeira de cada idioma é a voz padrão; em Automático não há escolha. */
export const VOZES: Readonly<Record<string, readonly string[]>> = {
  en: [
    'af_heart',
    'af_alloy',
    'af_aoede',
    'af_bella',
    'af_jessica',
    'af_kore',
    'af_nicole',
    'af_nova',
    'af_river',
    'af_sarah',
    'af_sky',
    'am_adam',
    'am_echo',
    'am_eric',
    'am_fenrir',
    'am_liam',
    'am_michael',
    'am_onyx',
    'am_puck',
    'am_santa',
  ],
  es: ['ef_dora', 'em_alex', 'em_santa'],
  fr: ['ff_siwis'],
  hi: ['hf_alpha', 'hf_beta', 'hm_omega', 'hm_psi'],
  it: ['if_sara', 'im_nicola'],
  pt: ['pf_dora', 'pm_alex', 'pm_santa'],
  ja: ['jf_alpha', 'jf_gongitsune', 'jf_nezumi', 'jf_tebukuro', 'jm_kumo'],
  'zh-cn': VOZES_CHINES,
  'zh-tw': VOZES_CHINES,
};

export const VELOCIDADES: readonly [number, string][] = [
  [0.8, '0.8x — técnico (~117 WPM)'],
  [0.9, '0.9x (~131 WPM)'],
  [1, '1x — padrão (~146 WPM)'],
  [1.25, '1.25x (~182 WPM)'],
  [1.5, '1.5x'],
  [2, '2x'],
];

function livro(
  numero: number,
  dados: Pick<Livro, 'titulo' | 'criadoEm' | 'status' | 'capitulos'> & Partial<Livro>,
): Livro {
  const base: Livro = {
    id: `7c1d9e40-52ab-4f0e-9a31-${String(numero).padStart(12, '0')}`,
    temTexto: true,
    leitor: 'pymupdf',
    trechosExpressivos: 0,
    normalizar: false,
    custo: null,
    custoConfirmado: false,
    degradado: false,
    prontos: dados.status === 'ready' ? totalTrechos(dados.capitulos) : 0,
    prioridade: 0,
    ordemFila: numero,
    ciclosLeitura: 0,
    progresso: null,
    ...dados,
  };
  return base.status === 'error' ? base : { ...base, custo: estimarCusto(base) };
}

const ALIENISTA = livro(5, {
  titulo: 'O Alienista.pdf',
  criadoEm: '20/10/2026, 18:04:11',
  status: 'ready',
  capitulos: O_ALIENISTA,
  trechosExpressivos: 9,
  custoConfirmado: true,
  progresso: { trecho: 31, ms: 22_000 },
});

export const INICIAL: AudiobookState = {
  livros: [
    ALIENISTA,
    livro(4, {
      titulo: 'O Cortiço.pdf',
      criadoEm: '20/10/2026, 17:41:56',
      status: 'synthesizing',
      capitulos: partes(8, 45),
      prontos: 84,
    }),
    livro(3, {
      titulo: 'Contos Fluminenses.pdf',
      criadoEm: '20/10/2026, 17:20:33',
      status: 'pending_confirmation',
      capitulos: capitulos(
        ['Miss Dollar', 46],
        ['Luís Soares', 34],
        ['A mulher de preto', 52],
        ['O segredo de Augusta', 48],
        ['Confissões de uma viúva moça', 38],
        ['Linha reta e linha curva', 70],
        ['Frei Simão', 14],
      ),
      trechosExpressivos: 37,
    }),
    livro(2, {
      titulo: 'A Cartomante.pdf',
      criadoEm: '19/10/2026, 21:12:40',
      status: 'ready',
      capitulos: partes(2, 11),
      progresso: { trecho: 6, ms: 31_000 },
    }),
    livro(1, {
      titulo: 'Catálogo de sementes.pdf',
      criadoEm: '19/10/2026, 20:58:02',
      status: 'error',
      capitulos: [],
    }),
  ],
  player: {
    livroId: ALIENISTA.id,
    trecho: 31,
    ms: 22_000,
    tocando: false,
    esperando: false,
    retomar: null,
  },
  velocidade: 1,
  form: { arquivoId: null, idioma: '', voz: '', normalizar: false, status: '', erro: false },
  campoAbrir: { texto: ALIENISTA.titulo, livroId: ALIENISTA.id },
  naoEncontrado: null,
  avisoLista: '',
  dialogo: null,
  proximoNumero: 6,
  anuncio: '',
};

export const audiobookReducer = criarReducer({ inicial: INICIAL, pdfs: PDFS, vozes: VOZES });
