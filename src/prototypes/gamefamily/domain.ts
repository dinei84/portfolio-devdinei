/**
 * Regras do Rabisco (modo Individual), portadas do servidor do GameFamily. No jogo real elas
 * rodam no servidor; aqui, num reducer puro. O relógio também é estado: só anda com a ação `tempo`.
 */

export type Dificuldade = 'facil' | 'media' | 'dificil';
export const DIFICULDADES = ['facil', 'media', 'dificil'] as const;
export const VALOR: Record<Dificuldade, number> = { facil: 100, media: 200, dificil: 300 };
export const ROTULO: Record<Dificuldade, string> = {
  facil: 'Fácil',
  media: 'Média',
  dificil: 'Difícil',
};

export const SORTIDO = 'Sortido';
export const TEMAS = ['Animais', 'Comidas', 'Objetos'] as const;
export type Tema = (typeof TEMAS)[number];

export const SEGUNDOS_ESCOLHA = 30;
export const SEGUNDOS_REVELACAO = 20;
/** Tempo livre para pensar antes do primeiro traço. */
export const SEGUNDOS_PARA_COMECAR = 10;
const PASSO_DEMORA_SEGUNDOS = 5;
export const PASSO_DEMORA_PONTOS = 10;
export const MAXIMO_DEMORA = 50;

export interface Palavra {
  texto: string;
  tema: Tema;
  dificuldade: Dificuldade;
  /** Palpites errados que os parentes simulados dão antes de acertar. */
  chutes: readonly [string, string, string];
}

export interface Regras {
  tema: Tema | typeof SORTIDO;
  rodadas: number;
  segundos: 60 | 90 | 120;
}

export interface Jogador {
  id: string;
  nome: string;
  pontos: number;
}

export type Resultado = 'certo' | 'quase' | 'errado';
export type ItemDaConversa = { id: number; jogador: string; nome: string } & (
  { tipo: 'palpite'; texto: string } | { tipo: 'acerto'; pontos: number }
);

export type Fase = 'sala' | 'escolha' | 'desenho' | 'revelacao' | 'fim';

export interface Estado {
  fase: Fase;
  regras: Regras;
  /** Quem desenha segue esta ordem. O primeiro é o visitante. */
  jogadores: Jogador[];
  agora: number;
  /** Fim da fase atual. */
  prazo: number;
  /** Muda a cada vez de desenhar. */
  vez: number;
  rodada: number;
  desenhista: string;
  opcoes: Palavra[];
  marcada: number | null;
  palavra: Palavra | null;
  usadas: string[];
  /** Enquanto não há traço: a partir daqui a demora custa pontos. */
  comecarAte: number | null;
  demora: number;
  acertaram: string[];
  pontosDaVez: Record<string, number>;
  /** Devolvido só para quem palpitou. */
  ultimoPalpite: Record<string, { id: number; resultado: Resultado }>;
  conversa: ItemDaConversa[];
  proximoId: number;
  /** Relógio dos parentes simulados: só anda quando há desenho para olhar. */
  roteiroMs: number;
  roteiroPasso: number;
}

export interface Acervo {
  /** Oferecidas a quem visita. */
  doVisitante: readonly Palavra[];
  /** Oferecidas aos parentes: cada uma tem um desenho gravado. */
  dosParentes: readonly Palavra[];
}

export type Acao =
  | { type: 'regras'; regras: Partial<Regras> }
  | { type: 'comecar' }
  | { type: 'marcar'; jogador: string; indice: number }
  | { type: 'escolher'; jogador: string }
  | { type: 'primeiroTraco' }
  | { type: 'palpite'; jogador: string; texto: string }
  | { type: 'continuar' }
  | { type: 'voltarParaSala' }
  | { type: 'tempo'; ms: number; tinta: number }
  | { type: 'reset' };

// ---------- Pontos ----------

/** Quanto antes o acerto, mais pontos: no fim do tempo, vale metade. */
export const pontosDoAcerto = (valor: number, restanteMs: number, totalMs: number) =>
  Math.round(valor * (0.5 + (0.5 * restanteMs) / totalMs));

/** Quem desenha ganha até metade do valor, conforme quantos acertarem. */
export const pontosDoDesenhista = (valor: number, acertos: number, adivinhadores: number) =>
  adivinhadores === 0 ? 0 : Math.round((valor * 0.5 * acertos) / adivinhadores);

/** Pontos perdidos por começar `atrasoMs` depois do tempo livre (negativo = a tempo). */
export function punicaoPorDemora(atrasoMs: number): number {
  if (atrasoMs < 0) return 0;
  const passos = 1 + Math.floor(atrasoMs / (PASSO_DEMORA_SEGUNDOS * 1000));
  return Math.min(MAXIMO_DEMORA, PASSO_DEMORA_PONTOS * passos);
}

// ---------- Comparação de palpites ----------

const MIN_LETRAS_PARA_QUASE = 4;
const CONECTIVOS = new Set(['com', 'das', 'dos', 'nas', 'nos', 'uma', 'pelo', 'pela']);

const partesDe = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);

export function compararPalpite(palpite: string, palavra: string): Resultado {
  const partes = partesDe(palavra);
  const alvo = partes.join('');
  const digitadas = partesDe(palpite);
  const digitado = digitadas.join('');
  if (digitado === alvo) return 'certo';
  if (alvo.length >= MIN_LETRAS_PARA_QUASE && digitado.includes(alvo)) return 'quase';
  // Todas as sequências de palavras vizinhas: "um elefnate" entrega "elefante".
  const trechos = digitadas.flatMap((_, inicio) =>
    digitadas
      .slice(inicio)
      .map((__, tamanho) => digitadas.slice(inicio, inicio + tamanho + 1).join('')),
  );
  if (trechos.some((trecho) => entrega(trecho, alvo))) return 'quase';
  const fortes =
    partes.length > 1 ? partes.filter((parte) => parte.length > 2 && !CONECTIVOS.has(parte)) : [];
  return fortes.some((parte) => digitadas.some((digitada) => entrega(digitada, parte)))
    ? 'quase'
    : 'errado';
}

/** Quem ler `digitado` descobre `alvo`? */
function entrega(digitado: string, alvo: string): boolean {
  if (singular(digitado) === singular(alvo) || radical(digitado) === radical(alvo)) return true;
  if (alvo.length < MIN_LETRAS_PARA_QUASE) {
    return digitado.length === alvo.length + 1 && digitado.startsWith(alvo);
  }
  return distancia(digitado, alvo) <= Math.min(3, Math.floor(alvo.length / 4));
}

const singular = (palavra: string) =>
  palavra
    .replace(/(oes|aes|aos)$/, 'ao')
    .replace(/ns$/, 'm')
    .replace(/([aeou])is$/, '$1l')
    .replace(/([rz])es$/, '$1')
    .replace(/s$/, '');

/** "gatinho" e "gato" viram "gat". */
const radical = (palavra: string) => singular(palavra).replace(/(z?inh)?[aeo]$/, '');

/** Letras a mais, a menos, trocadas por outra ou invertidas com a vizinha. */
function distancia(a: string, b: string): number {
  let antepenultima: number[] = [];
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const linha = [i];
    for (let j = 1; j <= b.length; j++) {
      const troca = anterior[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1);
      linha[j] = Math.min(troca, anterior[j] + 1, linha[j - 1] + 1);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        linha[j] = Math.min(linha[j], antepenultima[j - 2] + 1);
      }
    }
    antepenultima = anterior;
    anterior = linha;
  }
  return anterior[b.length];
}

// ---------- Leitura do estado ----------

export type Colocado = Jogador & { posicao: number };

/** Empatados dividem a mesma posição. */
export function classificar(jogadores: readonly Jogador[]): Colocado[] {
  return [...jogadores]
    .sort((a, b) => b.pontos - a.pontos || a.nome.localeCompare(b.nome, 'pt-BR'))
    .map((jogador, _, todos) => ({
      ...jogador,
      posicao: todos.findIndex((outro) => outro.pontos === jogador.pontos) + 1,
    }));
}

/** O que os outros veem da palavra: "ovo frito" vira "___ _____". */
export const mascara = (texto: string) => texto.normalize('NFC').replace(/[\p{L}\p{N}]/gu, '_');

export const duracaoDaFase = ({ fase, regras }: Estado) =>
  ({
    sala: 0,
    escolha: SEGUNDOS_ESCOLHA,
    desenho: regras.segundos,
    revelacao: SEGUNDOS_REVELACAO,
    fim: 0,
  })[fase];

const faltamAcertar = ({ jogadores, desenhista, acertaram }: Estado) =>
  jogadores.filter(({ id }) => id !== desenhista && !acertaram.includes(id));

// ---------- Parentes simulados ----------

interface Passo {
  aos: number;
  jogador: string;
  texto: string;
  /** Quanto desenho precisa existir na folha, em unidades da tela lógica. */
  tinta: number;
}

const POUCA_TINTA = 150;
const TINTA_PARA_ACERTAR = 900;
const ESCOLHA_DO_PARENTE = { marca: 1500, confirma: 4500 };

/** Erro de digitação que o jogo trata como "quase": as duas últimas letras trocadas. */
const comErro = (texto: string) => texto.slice(0, -2) + texto.at(-1) + texto.at(-2);

/** Eles não reconhecem o desenho: seguem este roteiro, contado a partir do primeiro traço. */
export function roteiroDosParentes(estado: Estado): Passo[] {
  const { palavra, jogadores, desenhista, vez } = estado;
  if (!palavra) return [];
  const parentes = jogadores.slice(1).filter(({ id }) => id !== desenhista);
  const quem = (n: number) => parentes[(n + vez) % parentes.length].id;
  const [a, b, c] = palavra.chutes;
  const passos: Passo[] = [
    { aos: 4, jogador: quem(0), texto: a, tinta: POUCA_TINTA },
    { aos: 8, jogador: quem(1), texto: b, tinta: POUCA_TINTA },
    { aos: 12, jogador: quem(2), texto: c, tinta: POUCA_TINTA },
    { aos: 16, jogador: quem(1), texto: comErro(palavra.texto), tinta: TINTA_PARA_ACERTAR },
    { aos: 21, jogador: quem(0), texto: palavra.texto, tinta: TINTA_PARA_ACERTAR },
    { aos: 27, jogador: quem(1), texto: palavra.texto, tinta: TINTA_PARA_ACERTAR },
  ];
  if (parentes.length > 2) {
    passos.push({ aos: 34, jogador: quem(2), texto: palavra.texto, tinta: TINTA_PARA_ACERTAR });
  }
  return passos;
}

// ---------- Andamento ----------

export function criarEstadoInicial(jogadores: readonly Omit<Jogador, 'pontos'>[]): Estado {
  return {
    fase: 'sala',
    regras: { tema: SORTIDO, rodadas: 1, segundos: 60 },
    jogadores: jogadores.map((jogador) => ({ ...jogador, pontos: 0 })),
    agora: 0,
    prazo: 0,
    vez: 0,
    rodada: 1,
    desenhista: '',
    opcoes: [],
    marcada: null,
    palavra: null,
    usadas: [],
    comecarAte: null,
    demora: 0,
    acertaram: [],
    pontosDaVez: {},
    ultimoPalpite: {},
    conversa: [],
    proximoId: 1,
    roteiroMs: 0,
    roteiroPasso: 0,
  };
}

/** Uma palavra de cada dificuldade; só repete quando não há inédita. */
function oferecer(estado: Estado, palavras: readonly Palavra[], vez: number): Palavra[] {
  const { tema } = estado.regras;
  return DIFICULDADES.map((dificuldade) => {
    const possiveis = palavras.filter(
      (palavra) =>
        palavra.dificuldade === dificuldade && (tema === SORTIDO || palavra.tema === tema),
    );
    const ineditas = possiveis.filter(({ texto }) => !estado.usadas.includes(texto));
    const lista = ineditas.length > 0 ? ineditas : possiveis;
    return lista[vez % lista.length];
  });
}

function novaVez(estado: Estado, posicao: number, acervo: Acervo): Estado {
  const vez = estado.vez + 1;
  return {
    ...estado,
    fase: 'escolha',
    vez,
    prazo: estado.agora + SEGUNDOS_ESCOLHA * 1000,
    desenhista: estado.jogadores[posicao].id,
    opcoes: oferecer(estado, posicao === 0 ? acervo.doVisitante : acervo.dosParentes, vez - 1),
    marcada: null,
    palavra: null,
    comecarAte: null,
    demora: 0,
    acertaram: [],
    pontosDaVez: {},
    ultimoPalpite: {},
    conversa: [],
    roteiroMs: 0,
    roteiroPasso: 0,
  };
}

function proximaVez(estado: Estado, acervo: Acervo): Estado {
  const posicao = posicaoDoDesenhista(estado) + 1;
  if (posicao < estado.jogadores.length) return novaVez(estado, posicao, acervo);
  if (estado.rodada < estado.regras.rodadas) {
    return novaVez({ ...estado, rodada: estado.rodada + 1 }, 0, acervo);
  }
  return { ...estado, fase: 'fim', pontosDaVez: {}, acertaram: [] };
}

const posicaoDoDesenhista = ({ jogadores, desenhista }: Estado) =>
  jogadores.findIndex(({ id }) => id === desenhista);

function comecarDesenho(estado: Estado, indice: number): Estado {
  const palavra = estado.opcoes[indice];
  return {
    ...estado,
    fase: 'desenho',
    palavra,
    usadas: [...estado.usadas, palavra.texto],
    prazo: estado.agora + estado.regras.segundos * 1000,
    comecarAte: estado.agora + SEGUNDOS_PARA_COMECAR * 1000,
  };
}

function somar(estado: Estado, jogador: string, pontos: number): Estado {
  return {
    ...estado,
    jogadores: estado.jogadores.map((outro) =>
      outro.id === jogador ? { ...outro, pontos: outro.pontos + pontos } : outro,
    ),
    pontosDaVez: {
      ...estado.pontosDaVez,
      [jogador]: (estado.pontosDaVez[jogador] ?? 0) + pontos,
    },
  };
}

/** Cobra a demora de quem está começando agora, ou nem começou e a vez acabou. */
function cobrarDemora(estado: Estado): Estado {
  if (estado.comecarAte === null) return estado;
  const demora = punicaoPorDemora(estado.agora - estado.comecarAte);
  const iniciado = { ...estado, comecarAte: null, demora };
  return demora > 0 ? somar(iniciado, estado.desenhista, -demora) : iniciado;
}

function encerrarVez(estado: Estado): Estado {
  let novo = cobrarDemora(estado);
  const acertos = novo.acertaram.length;
  if (novo.palavra && acertos > 0) {
    const pontos = pontosDoDesenhista(
      VALOR[novo.palavra.dificuldade],
      acertos,
      novo.jogadores.length - 1,
    );
    novo = somar(novo, novo.desenhista, pontos);
  }
  return { ...novo, fase: 'revelacao', prazo: novo.agora + SEGUNDOS_REVELACAO * 1000 };
}

function palpitar(estado: Estado, id: string, texto: string): Estado {
  const jogador = estado.jogadores.find((outro) => outro.id === id);
  if (
    estado.fase !== 'desenho' ||
    !estado.palavra ||
    !jogador ||
    !texto ||
    id === estado.desenhista ||
    estado.acertaram.includes(id)
  ) {
    return estado;
  }
  const resultado = compararPalpite(texto, estado.palavra.texto);
  const item = { id: estado.proximoId, jogador: id, nome: jogador.nome };
  const novo: Estado = {
    ...estado,
    proximoId: item.id + 1,
    ultimoPalpite: { ...estado.ultimoPalpite, [id]: { id: item.id, resultado } },
  };
  // "Quase" fica entre o jogo e quem palpitou: publicado, entregaria a palavra.
  if (resultado === 'quase') return novo;
  if (resultado === 'errado') {
    return { ...novo, conversa: [...novo.conversa, { ...item, tipo: 'palpite', texto }] };
  }
  const pontos = pontosDoAcerto(
    VALOR[estado.palavra.dificuldade],
    estado.prazo - estado.agora,
    estado.regras.segundos * 1000,
  );
  const comAcerto = somar(
    {
      ...novo,
      acertaram: [...novo.acertaram, id],
      conversa: [...novo.conversa, { ...item, tipo: 'acerto', pontos }],
    },
    id,
    pontos,
  );
  return faltamAcertar(comAcerto).length === 0 ? encerrarVez(comAcerto) : comAcerto;
}

function avancarParentes(estado: Estado, ms: number, tinta: number): Estado {
  if (estado.comecarAte !== null) return estado;
  const passo = roteiroDosParentes(estado)[estado.roteiroPasso];
  if (!passo || tinta < passo.tinta) return estado;
  const roteiroMs = estado.roteiroMs + ms;
  if (roteiroMs < passo.aos * 1000) return { ...estado, roteiroMs };
  return palpitar(
    { ...estado, roteiroMs, roteiroPasso: estado.roteiroPasso + 1 },
    passo.jogador,
    passo.texto,
  );
}

function passarTempo(anterior: Estado, ms: number, tinta: number, acervo: Acervo): Estado {
  if (anterior.fase === 'sala' || anterior.fase === 'fim') return anterior;
  const estado = { ...anterior, agora: anterior.agora + ms };
  const venceu = estado.agora >= estado.prazo;
  if (estado.fase === 'revelacao') return venceu ? proximaVez(estado, acervo) : estado;
  if (estado.fase === 'desenho') {
    return venceu ? encerrarVez(estado) : avancarParentes(estado, ms, tinta);
  }

  const posicao = posicaoDoDesenhista(estado);
  if (posicao > 0) {
    const passou = SEGUNDOS_ESCOLHA * 1000 - (estado.prazo - estado.agora);
    const preferida = (posicao - 1) % estado.opcoes.length;
    if (passou >= ESCOLHA_DO_PARENTE.confirma) {
      return comecarDesenho(estado, estado.marcada ?? preferida);
    }
    if (passou >= ESCOLHA_DO_PARENTE.marca && estado.marcada === null) {
      return { ...estado, marcada: preferida };
    }
  }
  // Sem nenhuma marcada, o jogo decide. O servidor real sorteia.
  return venceu ? comecarDesenho(estado, estado.marcada ?? estado.vez % 3) : estado;
}

export const criarReducer =
  (acervo: Acervo) =>
  (estado: Estado, acao: Acao): Estado => {
    switch (acao.type) {
      case 'regras':
        return estado.fase === 'sala'
          ? { ...estado, regras: { ...estado.regras, ...acao.regras } }
          : estado;
      case 'comecar': {
        if (estado.fase !== 'sala' && estado.fase !== 'fim') return estado;
        const jogadores = estado.jogadores.map((jogador) => ({ ...jogador, pontos: 0 }));
        return novaVez({ ...estado, jogadores, rodada: 1, usadas: [] }, 0, acervo);
      }
      case 'marcar':
        return estado.fase === 'escolha' &&
          acao.jogador === estado.desenhista &&
          estado.opcoes[acao.indice]
          ? { ...estado, marcada: acao.indice }
          : estado;
      case 'escolher':
        return estado.fase === 'escolha' &&
          acao.jogador === estado.desenhista &&
          estado.marcada !== null
          ? comecarDesenho(estado, estado.marcada)
          : estado;
      case 'primeiroTraco':
        return estado.fase === 'desenho' ? cobrarDemora(estado) : estado;
      case 'palpite':
        return palpitar(estado, acao.jogador, acao.texto.trim());
      case 'continuar':
        return estado.fase === 'revelacao' ? proximaVez(estado, acervo) : estado;
      case 'voltarParaSala':
        return {
          ...estado,
          fase: 'sala',
          jogadores: estado.jogadores.map((jogador) => ({ ...jogador, pontos: 0 })),
        };
      case 'tempo':
        return passarTempo(estado, acao.ms, acao.tinta, acervo);
      case 'reset':
        return criarEstadoInicial(estado.jogadores);
    }
  };
