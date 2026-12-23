import { INITIAL_AUDIOBOOK } from './fixtures';

export type EtapaId = 'extracao' | 'ocr' | 'api';

/** A cadeia, da leitura mais barata para a mais cara. */
export const ETAPAS: readonly { id: EtapaId; nome: string; resumo: string }[] = [
  { id: 'extracao', nome: 'Extração', resumo: 'lê o texto que já está no PDF.' },
  { id: 'ocr', nome: 'OCR', resumo: 'reconhece o texto na imagem da página.' },
  { id: 'api', nome: 'API paga', resumo: 'último recurso, tem custo.' },
];

/** Confiança mínima, em %, para aceitar um texto. Fixa e fictícia, como as dos capítulos. */
export const LIMIAR = 80;

/** Tempo de cada leitura simulada. */
export const LEITURA_MS = 1200;
/** O player corre 10 vezes mais rápido: 1 segundo do capítulo a cada 100 ms. */
export const SEGUNDO_MS = 100;

export type Decisao = 'aceitar' | 'próxima etapa';

export interface Leitura {
  etapa: EtapaId;
  confianca: number;
  decisao: Decisao;
}

export interface Capitulo {
  id: string;
  /** Ex.: "Capítulo 1". */
  nome: string;
  titulo: string;
  qualidade: string;
  /** Duração simulada, em segundos inteiros. */
  duracao: number;
  /** Confiança simulada de cada etapa, em %. */
  confianca: Readonly<Record<EtapaId, number>>;
  /** Etapas já feitas, na ordem da cadeia. */
  leituras: readonly Leitura[];
}

export interface AudiobookState {
  escolhido: boolean;
  /** Depois de iniciar, os capítulos estão na fila. */
  iniciado: boolean;
  capitulos: readonly Capitulo[];
  player: {
    /** Capítulo no player, ou `null` enquanto nenhum foi concluído. */
    capitulo: string | null;
    /** Segundo em que o player está. */
    tempo: number;
    andando: boolean;
  };
  /** O que acabou de acontecer, lido pelo leitor de tela. */
  mensagem: string;
  /** Quantos avisos já saíram. Muda até quando o texto se repete, para ele ser lido de novo. */
  avisos: number;
}

export type AudiobookAction =
  | { type: 'escolher' }
  | { type: 'iniciar' }
  /** Termina a leitura em andamento (o componente chama a cada `LEITURA_MS`). */
  | { type: 'lerEtapa' }
  | { type: 'porNoPlayer'; capitulo: string }
  | { type: 'alternarPlayer' }
  /** Passa um segundo do capítulo (o componente chama a cada `SEGUNDO_MS`). */
  | { type: 'passarSegundo' }
  | { type: 'reset' };

/** Aceita a partir do limiar. Depois da API paga não há outra etapa, então ela é sempre aceita. */
export const decidir = (etapa: EtapaId, confianca: number): Decisao =>
  confianca >= LIMIAR || etapa === ETAPAS[ETAPAS.length - 1].id ? 'aceitar' : 'próxima etapa';

export const concluido = ({ leituras }: Capitulo): boolean =>
  leituras.at(-1)?.decisao === 'aceitar';

/** Um capítulo por vez: o primeiro da fila que ainda não terminou. */
export const emAndamento = ({ iniciado, capitulos }: AudiobookState): Capitulo | undefined =>
  iniciado ? capitulos.find((capitulo) => !concluido(capitulo)) : undefined;

/** Ex.: 75 -> "1:15". */
export const formatarTempo = (segundos: number): string =>
  `${Math.floor(segundos / 60)}:${String(segundos % 60).padStart(2, '0')}`;

const avisar = (state: AudiobookState, mensagem: string): AudiobookState => ({
  ...state,
  mensagem,
  avisos: state.avisos + 1,
});

function escolher(state: AudiobookState): AudiobookState {
  if (state.escolhido) return avisar(state, 'O PDF de exemplo já está escolhido.');
  return avisar({ ...state, escolhido: true }, 'PDF de exemplo escolhido. Nada foi enviado.');
}

function iniciar(state: AudiobookState): AudiobookState {
  if (!state.escolhido) return avisar(state, 'Escolha o PDF de exemplo antes de iniciar.');
  if (state.iniciado) {
    const texto = emAndamento(state)
      ? 'A conversão já está em andamento.'
      : 'A conversão terminou.';
    return avisar(state, texto);
  }
  return avisar(
    { ...state, iniciado: true },
    `${state.capitulos.length} capítulos na fila. Extração do ${state.capitulos[0].nome} em andamento.`,
  );
}

function lerEtapa(state: AudiobookState): AudiobookState {
  const atual = emAndamento(state);
  if (!atual) return state;
  const feitas = atual.leituras.length;
  const { id: etapa, nome } = ETAPAS[feitas];
  const confianca = atual.confianca[etapa];
  const decisao = decidir(etapa, confianca);
  const lido = { ...atual, leituras: [...atual.leituras, { etapa, confianca, decisao }] };
  const capitulos = state.capitulos.map((capitulo) => (capitulo === atual ? lido : capitulo));
  const inicio = `${atual.nome}, ${nome}: ${confianca}% de confiança`;

  if (decisao === 'próxima etapa') {
    const proxima = ETAPAS[feitas + 1];
    const custo = proxima.id === 'api' ? ', último recurso, com custo' : '';
    return avisar(
      { ...state, capitulos },
      `${inicio}, abaixo do limiar. Próxima etapa: ${proxima.nome}${custo}.`,
    );
  }
  const prontos = capitulos.filter(concluido).length;
  // O primeiro capítulo pronto já vai para o player, parado.
  const player = state.player.capitulo ? state.player : { ...state.player, capitulo: atual.id };
  return avisar(
    { ...state, capitulos, player },
    `${inicio}, aceito. ${prontos} de ${capitulos.length} capítulos concluídos.`,
  );
}

function porNoPlayer(state: AudiobookState, id: string): AudiobookState {
  const capitulo = state.capitulos.find((opcao) => opcao.id === id);
  if (!capitulo || !concluido(capitulo)) return state;
  if (state.player.capitulo === id) return avisar(state, `${capitulo.nome} já está no player.`);
  return avisar(
    { ...state, player: { capitulo: id, tempo: 0, andando: false } },
    `${capitulo.nome} no player, parado em 0:00.`,
  );
}

function alternarPlayer(state: AudiobookState): AudiobookState {
  const { player } = state;
  const capitulo = state.capitulos.find((opcao) => opcao.id === player.capitulo);
  if (!capitulo) return state;
  if (player.andando) {
    return avisar(
      { ...state, player: { ...player, andando: false } },
      `Player pausado em ${formatarTempo(player.tempo)}.`,
    );
  }
  const tempo = player.tempo < capitulo.duracao ? player.tempo : 0;
  return avisar(
    { ...state, player: { ...player, tempo, andando: true } },
    `Player andando a partir de ${formatarTempo(tempo)}, sem áudio.`,
  );
}

function passarSegundo(state: AudiobookState): AudiobookState {
  const { player } = state;
  const capitulo = state.capitulos.find((opcao) => opcao.id === player.capitulo);
  if (!capitulo || !player.andando) return state;
  const tempo = player.tempo + 1;
  // Sem aviso a cada segundo: o leitor de tela falaria sem parar.
  if (tempo < capitulo.duracao) return { ...state, player: { ...player, tempo } };
  return avisar(
    { ...state, player: { ...player, tempo: capitulo.duracao, andando: false } },
    `${capitulo.nome} chegou ao fim.`,
  );
}

/** Regras do vislumbre do audiobook (T-13, CA-06). `reset` devolve o estado de fixtures.ts (CA-09). */
export function audiobookReducer(state: AudiobookState, action: AudiobookAction): AudiobookState {
  switch (action.type) {
    case 'escolher':
      return escolher(state);
    case 'iniciar':
      return iniciar(state);
    case 'lerEtapa':
      return lerEtapa(state);
    case 'porNoPlayer':
      return porNoPlayer(state, action.capitulo);
    case 'alternarPlayer':
      return alternarPlayer(state);
    case 'passarSegundo':
      return passarSegundo(state);
    case 'reset':
      return INITIAL_AUDIOBOOK;
  }
}
