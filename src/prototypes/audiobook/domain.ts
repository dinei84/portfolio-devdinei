/**
 * Regras do protótipo de audiobook, espelhadas do app real (github.com/dinei84/listening):
 * fila com um worker só, pausa cooperativa, estimativa e teto de custo, escolha de voz por
 * trecho e linha de tempo do livro. Reducer puro: o tempo entra por ações, nunca por Date.now.
 */

export type StatusLivro =
  | 'uploaded'
  | 'extracting'
  | 'pending_confirmation'
  | 'synthesizing'
  | 'paused'
  | 'ready'
  | 'error';

/** Quem está lendo o PDF: o texto embutido (PyMuPDF) ou o OCR (Tesseract). */
export type Leitor = 'pymupdf' | 'tesseract';

export interface Capitulo {
  titulo: string;
  trechos: number;
}

export interface Progresso {
  trecho: number;
  ms: number;
}

/** PDF que o visitante pode "enviar". */
export interface PdfExemplo {
  id: string;
  arquivo: string;
  descricao: string;
  /** Falso em PDF escaneado: sem camada de texto, só o OCR lê. */
  temTexto: boolean;
  capitulos: readonly Capitulo[];
  /** Trechos com 3 ou mais frases com "!" ou "?". */
  trechosExpressivos: number;
}

export interface Livro {
  id: string;
  titulo: string;
  criadoEm: string;
  status: StatusLivro;
  temTexto: boolean;
  leitor: Leitor;
  capitulos: readonly Capitulo[];
  trechosExpressivos: number;
  normalizar: boolean;
  /** Nulo enquanto o PDF não foi lido: é diferente de custo zero. */
  custo: Custo | null;
  custoConfirmado: boolean;
  /** Estimativa acima do teto: o livro inteiro fica na voz local. */
  degradado: boolean;
  prontos: number;
  prioridade: number;
  ordemFila: number;
  /** Quantos ciclos o worker já gastou na etapa de leitura atual. */
  ciclosLeitura: number;
  progresso: Progresso | null;
}

/** Valores em milionésimos de dólar (inteiros): um trecho custa frações de centavo. */
export interface Custo {
  total: number;
  premium: number;
  trechosPremium: number;
  trechosTotais: number;
}

export interface Player {
  livroId: string;
  /** Nulo até começar a tocar, ou enquanto a pergunta "Retomar?" está aberta. */
  trecho: number | null;
  ms: number;
  tocando: boolean;
  /** Tocou tudo o que já foi sintetizado e espera o próximo trecho. */
  esperando: boolean;
  retomar: Progresso | null;
}

export type Dialogo =
  { tipo: 'arquivos' } | { tipo: 'deletar'; livroId: string } | { tipo: 'alerta'; texto: string };

export interface AudiobookState {
  livros: readonly Livro[];
  player: Player | null;
  velocidade: number;
  form: {
    arquivoId: string | null;
    idioma: string;
    voz: string;
    normalizar: boolean;
    status: string;
    erro: boolean;
  };
  campoAbrir: { texto: string; livroId: string | null };
  /** Id digitado que não existe, mostrado como erro no lugar do player. */
  naoEncontrado: string | null;
  avisoLista: string;
  dialogo: Dialogo | null;
  proximoNumero: number;
  /** Só para leitor de tela: muda em cada acontecimento, não a cada trecho. */
  anuncio: string;
}

export type AudiobookAction =
  | { type: 'abrirArquivos' }
  | { type: 'escolherArquivo'; arquivoId: string }
  | { type: 'mudarIdioma'; idioma: string }
  | { type: 'mudarVoz'; voz: string }
  | { type: 'alternarNormalizar' }
  | { type: 'enviar' }
  | { type: 'atualizarLista' }
  | { type: 'abrirLivro'; livroId: string }
  | { type: 'digitarId'; texto: string }
  | { type: 'abrirPorId' }
  | { type: 'priorizar'; livroId: string }
  | { type: 'confirmarCusto'; livroId: string }
  | { type: 'pedirDeletar'; livroId: string }
  | { type: 'deletar' }
  | { type: 'fecharDialogo' }
  | { type: 'retomar' }
  | { type: 'comecarDoInicio' }
  | { type: 'alternarPlay' }
  | { type: 'anterior' }
  | { type: 'proximo' }
  | { type: 'pular'; ms: number }
  | { type: 'buscar'; ms: number }
  | { type: 'tocarCapitulo'; indice: number }
  | { type: 'mudarVelocidade'; velocidade: number }
  | { type: 'relogio'; ms: number }
  | { type: 'cicloWorker' }
  | { type: 'reset' };

/** Dados fixos de que o reducer precisa. */
export interface Catalogo {
  inicial: AudiobookState;
  pdfs: readonly PdfExemplo[];
  vozes: Readonly<Record<string, readonly string[]>>;
}

export const SALTO_MS = 15_000;
/** Depois de 3 s, "Anterior" reinicia o trecho em vez de voltar um. */
export const REINICIA_TRECHO_MS = 3_000;
export const TETO_MICROS = 3_000_000;
/** Cada trecho tem perto de mil caracteres. */
export const PREMIUM_MICROS_POR_TRECHO = 14_700;
export const IA_MICROS_POR_TRECHO = 1_200;
/** Ciclos de leitura e de síntese são acelerados na simulação. */
export const CICLOS_LEITURA = 3;
const CICLOS_SINTESE = 26;

const numero = (n: number) => n.toLocaleString('pt-BR');

export function totalTrechos(capitulos: readonly Capitulo[]): number {
  return capitulos.reduce((total, capitulo) => total + capitulo.trechos, 0);
}

/** Duração de um trecho: varia, mas é sempre a mesma para o mesmo índice. */
export function duracaoTrecho(indice: number): number {
  return 52_000 + ((indice * 7_919) % 17) * 1_000;
}

/** Milissegundo do livro em que o trecho começa. */
export function inicioDoTrecho(indice: number): number {
  let ms = 0;
  for (let i = 0; i < indice; i += 1) ms += duracaoTrecho(i);
  return ms;
}

/** Converte uma posição do livro em trecho + posição dentro dele, sem sair da faixa. */
export function localizar(ms: number, trechos: number): Progresso {
  let resto = Math.max(0, ms);
  for (let trecho = 0; trecho < trechos; trecho += 1) {
    const duracao = duracaoTrecho(trecho);
    if (resto < duracao) return { trecho, ms: resto };
    resto -= duracao;
  }
  const ultimo = Math.max(0, trechos - 1);
  return { trecho: ultimo, ms: trechos > 0 ? duracaoTrecho(ultimo) : 0 };
}

export function posicaoNoLivro(player: Player): number {
  return player.trecho === null ? 0 : inicioDoTrecho(player.trecho) + player.ms;
}

export function capituloDoTrecho(capitulos: readonly Capitulo[], trecho: number): number {
  let fim = 0;
  for (const [indice, capitulo] of capitulos.entries()) {
    fim += capitulo.trechos;
    if (trecho < fim) return indice;
  }
  return capitulos.length - 1;
}

export function primeiroTrecho(capitulos: readonly Capitulo[], indice: number): number {
  return totalTrechos(capitulos.slice(0, indice));
}

/** Trechos expressivos espalhados por igual no livro. */
function trechosPremiumAte(livro: Livro, quantos: number): number {
  if (livro.degradado) return 0;
  return Math.floor((quantos * livro.trechosExpressivos) / totalTrechos(livro.capitulos));
}

export function vozPremium(livro: Livro, trecho: number): boolean {
  return trechosPremiumAte(livro, trecho + 1) > trechosPremiumAte(livro, trecho);
}

export function contarVozes(livro: Livro): { local: number; premium: number } {
  const premium = trechosPremiumAte(livro, livro.prontos);
  return { local: livro.prontos - premium, premium };
}

export function estimarCusto(livro: Livro): Custo {
  const trechosTotais = totalTrechos(livro.capitulos);
  const premium = livro.trechosExpressivos * PREMIUM_MICROS_POR_TRECHO;
  const ia = livro.normalizar ? trechosTotais * IA_MICROS_POR_TRECHO : 0;
  return {
    total: premium + ia,
    premium,
    trechosPremium: livro.trechosExpressivos,
    trechosTotais,
  };
}

/** Milionésimos de dólar inteiros em "US$ 0,54". */
export function formatarUSD(micros: number): string {
  const centavos = Math.round(micros / 10_000);
  return `US$ ${Math.floor(centavos / 100)},${String(centavos % 100).padStart(2, '0')}`;
}

/** `m:ss`, ou `h:mm:ss` a partir de uma hora. */
export function formatarTempo(ms: number): string {
  const total = Math.floor(Math.max(0, ms) / 1_000);
  const horas = Math.floor(total / 3_600);
  const minutos = Math.floor((total % 3_600) / 60);
  const segundos = String(total % 60).padStart(2, '0');
  return horas > 0
    ? `${horas}:${String(minutos).padStart(2, '0')}:${segundos}`
    : `${minutos}:${segundos}`;
}

export function rotuloStatus(status: StatusLivro): string {
  switch (status) {
    case 'uploaded':
      return 'Na fila — aguardando processamento';
    case 'extracting':
      return 'Extraindo';
    case 'synthesizing':
      return 'Sintetizando';
    case 'ready':
      return 'Pronto';
    case 'error':
      return 'Erro';
    case 'paused':
      return 'Pausado';
    case 'pending_confirmation':
      return 'Aguardando confirmação de custo';
  }
}

export const podePriorizar = (livro: Livro) =>
  livro.status === 'uploaded' || livro.status === 'paused';

/** Linha de status do player, com as mesmas frases do app. */
export function mensagemPlayer(livro: Livro, player: Player): string {
  const tem = livro.prontos > 0;
  switch (livro.status) {
    case 'pending_confirmation':
      return 'Aguardando confirmação de custo.';
    case 'paused':
      return tem ? 'Pausado — tocando o que já foi sintetizado.' : 'Pausado.';
    case 'error':
      return tem
        ? `Erro no processamento — tocando os ${livro.prontos} trecho(s) já sintetizados.`
        : 'Erro: processamento falhou.';
    case 'ready':
      if (livro.degradado) return 'Pronto — processado com voz local (custo acima do teto).';
      return player.esperando ? 'Fim do áudio.' : 'Pronto.';
    case 'synthesizing': {
      if (player.esperando) return 'Aguardando próximo trecho...';
      const total = totalTrechos(livro.capitulos);
      const progresso = `Sintetizando: ${numero(livro.prontos)} de ${numero(total)} chunks`;
      return tem ? `${progresso} — tocando o que já está pronto` : progresso;
    }
    default:
      return `Status: ${rotuloStatus(livro.status)}`;
  }
}

/** De onde vem o número do banner de custo. */
export function detalharCusto(custo: Custo): string {
  const partes = [`Custo estimado: ${formatarUSD(custo.total)}.`];
  if (custo.trechosPremium > 0) {
    const porcento = ((custo.trechosPremium / custo.trechosTotais) * 100).toLocaleString('pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
    partes.push(
      `${numero(custo.trechosPremium)} de ${numero(custo.trechosTotais)} trechos (${porcento}%) vão para a voz premium, a ${formatarUSD(custo.premium)}.`,
      `Os outros ${numero(custo.trechosTotais - custo.trechosPremium)} ficam na voz local, que não custa nada.`,
    );
  } else {
    partes.push('Nenhum trecho vai para a voz premium neste livro.');
  }
  return partes.join(' ');
}

export function livroAberto(state: AudiobookState): Livro | undefined {
  return state.livros.find((livro) => livro.id === state.player?.livroId);
}

const trocar = (livros: readonly Livro[], id: string, mudanca: Partial<Livro>) =>
  livros.map((livro) => (livro.id === id ? { ...livro, ...mudanca } : livro));

/** Aplica o player novo e grava a posição no livro, como o app grava no servidor. */
function comPlayer(state: AudiobookState, player: Player): AudiobookState {
  const livros =
    player.trecho === null
      ? state.livros
      : trocar(state.livros, player.livroId, {
          progresso: { trecho: player.trecho, ms: player.ms },
        });
  return { ...state, player, livros };
}

function tocarTrecho(state: AudiobookState, trecho: number, ms = 0, tocando = true) {
  const livro = livroAberto(state);
  if (!state.player || !livro || trecho < 0 || trecho >= livro.prontos) return state;
  return comPlayer(state, {
    ...state.player,
    trecho,
    ms,
    tocando,
    esperando: false,
    retomar: null,
  });
}

function abrir(state: AudiobookState, livroId: string): AudiobookState {
  const livro = state.livros.find((item) => item.id === livroId);
  if (!livro) {
    return {
      ...state,
      player: null,
      naoEncontrado: livroId,
      anuncio: 'Erro: Livro não encontrado',
    };
  }
  const aberto: AudiobookState = {
    ...state,
    naoEncontrado: null,
    anuncio: `Livro aberto: ${livro.titulo}`,
    player: {
      livroId,
      trecho: null,
      ms: 0,
      tocando: false,
      esperando: false,
      retomar: livro.prontos > 0 ? livro.progresso : null,
    },
  };
  // Sem posição salva, o livro com áudio começa a tocar sozinho.
  return livro.prontos > 0 && !livro.progresso ? tocarTrecho(aberto, 0) : aberto;
}

function pularPara(state: AudiobookState, msNoLivro: number): AudiobookState {
  const livro = livroAberto(state);
  if (!state.player || !livro || livro.prontos === 0) return state;
  const alvo = localizar(msNoLivro, livro.prontos);
  return tocarTrecho(state, alvo.trecho, alvo.ms, state.player.tocando);
}

function avancarRelogio(state: AudiobookState, ms: number): AudiobookState {
  const { player } = state;
  const livro = livroAberto(state);
  if (!player?.tocando || player.trecho === null || !livro) return state;
  const posicao = player.ms + Math.round(ms * state.velocidade);
  const duracao = duracaoTrecho(player.trecho);
  if (posicao < duracao) return comPlayer(state, { ...player, ms: posicao });
  if (player.trecho + 1 < livro.prontos) {
    return comPlayer(state, { ...player, trecho: player.trecho + 1, ms: posicao - duracao });
  }
  return {
    ...comPlayer(state, { ...player, ms: duracao, tocando: false, esperando: true }),
    anuncio: livro.status === 'ready' ? 'Fim do áudio.' : 'Aguardando próximo trecho...',
  };
}

function enviar(state: AudiobookState, { pdfs }: Catalogo): AudiobookState {
  const pdf = pdfs.find((item) => item.id === state.form.arquivoId);
  if (!pdf) {
    const status = 'Selecione um arquivo PDF.';
    return { ...state, anuncio: status, form: { ...state.form, status, erro: true } };
  }
  const numero = state.proximoNumero;
  const id = `7c1d9e40-52ab-4f0e-9a31-${String(numero).padStart(12, '0')}`;
  const livro: Livro = {
    id,
    titulo: pdf.arquivo,
    criadoEm: `20/10/2026, 19:${String(30 + (numero % 30)).padStart(2, '0')}:08`,
    status: 'uploaded',
    temTexto: pdf.temTexto,
    leitor: 'pymupdf',
    capitulos: pdf.capitulos,
    trechosExpressivos: pdf.trechosExpressivos,
    normalizar: state.form.normalizar,
    custo: null,
    custoConfirmado: false,
    degradado: false,
    prontos: 0,
    prioridade: 0,
    ordemFila: numero,
    ciclosLeitura: 0,
    progresso: null,
  };
  const aberto = abrir({ ...state, livros: [livro, ...state.livros] }, id);
  return {
    ...aberto,
    proximoNumero: numero + 1,
    campoAbrir: { texto: id, livroId: null },
    avisoLista: '',
    anuncio: `${pdf.arquivo} enviado. ${rotuloStatus('uploaded')}.`,
    form: {
      arquivoId: null,
      idioma: '',
      voz: '',
      normalizar: false,
      status: `Enviado. id: ${id}`,
      erro: false,
    },
  };
}

/** Leitura concluída: estima o custo e decide entre seguir, pedir confirmação ou degradar. */
function aposLeitura(livro: Livro): Livro {
  const custo = estimarCusto(livro);
  const lido = { ...livro, custo };
  if (custo.total > TETO_MICROS) return { ...lido, degradado: true, status: 'synthesizing' };
  if (custo.total > 0) return { ...lido, status: 'pending_confirmation' };
  return { ...lido, status: 'synthesizing' };
}

/** Um passo do worker no livro que ele está processando. */
function processar(livro: Livro): Livro {
  if (livro.status === 'extracting') {
    const ciclosLeitura = livro.ciclosLeitura + 1;
    if (ciclosLeitura < CICLOS_LEITURA) return { ...livro, ciclosLeitura };
    if (livro.leitor === 'pymupdf' && !livro.temTexto) {
      return { ...livro, leitor: 'tesseract', ciclosLeitura: 0 };
    }
    return aposLeitura(livro);
  }
  const total = totalTrechos(livro.capitulos);
  const prontos = Math.min(total, livro.prontos + Math.max(1, Math.ceil(total / CICLOS_SINTESE)));
  return { ...livro, prontos, status: prontos === total ? 'ready' : 'synthesizing' };
}

function proximoDaFila(livros: readonly Livro[]): Livro | undefined {
  return livros
    .filter(podePriorizar)
    .sort((a, b) => b.prioridade - a.prioridade || a.ordemFila - b.ordemFila)[0];
}

function anunciarMudanca(antes: Livro, depois: Livro): string {
  if (antes.status !== depois.status) return `${depois.titulo}: ${rotuloStatus(depois.status)}.`;
  if (antes.leitor !== depois.leitor) return `${depois.titulo}: lendo as páginas com OCR.`;
  return '';
}

/** Um worker só: um livro por vez, e a pausa acontece sempre entre dois trechos. */
function cicloWorker(state: AudiobookState): AudiobookState {
  const ativo = state.livros.find(
    (livro) => livro.status === 'extracting' || livro.status === 'synthesizing',
  );
  const naFila = proximoDaFila(state.livros);
  const cede = ativo?.status === 'synthesizing' && naFila && naFila.prioridade > ativo.prioridade;

  let livros = state.livros;
  let anuncio: string;
  if (ativo && !cede) {
    const depois = processar(ativo);
    livros = trocar(livros, ativo.id, depois);
    anuncio = anunciarMudanca(ativo, depois);
  } else if (naFila) {
    if (ativo) livros = trocar(livros, ativo.id, { status: 'paused' });
    // Livro já lido (confirmado ou pausado) volta direto para a síntese.
    const status = naFila.custo ? 'synthesizing' : 'extracting';
    livros = trocar(livros, naFila.id, { status, ciclosLeitura: 0 });
    anuncio = `${naFila.titulo}: ${rotuloStatus(status)}.`;
  } else {
    return state;
  }

  const novo = { ...state, livros, anuncio: anuncio || state.anuncio };
  const { player } = novo;
  const aberto = livroAberto(novo);
  if (!player || !aberto || aberto.prontos === 0) return novo;
  // Primeiro trecho pronto começa a tocar; quem esperava o próximo segue dele.
  if (player.trecho === null && !player.retomar) return tocarTrecho(novo, 0);
  if (player.esperando && player.trecho !== null) return tocarTrecho(novo, player.trecho + 1);
  return novo;
}

function deletar(state: AudiobookState): AudiobookState {
  if (state.dialogo?.tipo !== 'deletar') return state;
  const { livroId } = state.dialogo;
  const livro = state.livros.find((item) => item.id === livroId);
  if (!livro) return { ...state, dialogo: null };
  // O worker pode estar gravando o áudio deste livro agora.
  if (livro.status === 'extracting' || livro.status === 'synthesizing') {
    const texto = 'Erro ao deletar: o livro ainda está em processamento.';
    return { ...state, dialogo: { tipo: 'alerta', texto } };
  }
  return {
    ...state,
    livros: state.livros.filter((item) => item.id !== livroId),
    player: state.player?.livroId === livroId ? null : state.player,
    dialogo: null,
    avisoLista: '',
    anuncio: `${livro.titulo} deletado.`,
  };
}

export function criarReducer(catalogo: Catalogo) {
  return function audiobookReducer(state: AudiobookState, acao: AudiobookAction): AudiobookState {
    const { player } = state;
    switch (acao.type) {
      case 'reset':
        return catalogo.inicial;
      case 'abrirArquivos':
        return { ...state, dialogo: { tipo: 'arquivos' } };
      case 'escolherArquivo':
        return {
          ...state,
          dialogo: null,
          form: { ...state.form, arquivoId: acao.arquivoId, status: '', erro: false },
        };
      case 'mudarIdioma':
        return {
          ...state,
          form: {
            ...state.form,
            idioma: acao.idioma,
            voz: catalogo.vozes[acao.idioma]?.[0] ?? '',
          },
        };
      case 'mudarVoz':
        return { ...state, form: { ...state.form, voz: acao.voz } };
      case 'alternarNormalizar':
        return { ...state, form: { ...state.form, normalizar: !state.form.normalizar } };
      case 'enviar':
        return enviar(state, catalogo);
      case 'atualizarLista':
        return { ...state, avisoLista: 'Lista atualizada.', anuncio: 'Lista atualizada.' };
      case 'abrirLivro': {
        const livro = state.livros.find((item) => item.id === acao.livroId);
        if (!livro) return state;
        const campoAbrir = { texto: livro.titulo, livroId: livro.id };
        return abrir({ ...state, campoAbrir }, livro.id);
      }
      case 'digitarId':
        return { ...state, campoAbrir: { texto: acao.texto, livroId: null } };
      case 'abrirPorId': {
        const id = state.campoAbrir.livroId ?? state.campoAbrir.texto.trim();
        return id ? abrir(state, id) : state;
      }
      case 'priorizar': {
        const livro = state.livros.find((item) => item.id === acao.livroId);
        if (!livro || !podePriorizar(livro)) return state;
        const maior = Math.max(...state.livros.map((item) => item.prioridade));
        return {
          ...state,
          livros: trocar(state.livros, livro.id, { prioridade: maior + 1 }),
          anuncio: `${livro.titulo} é o próximo da fila.`,
        };
      }
      case 'confirmarCusto': {
        const livro = state.livros.find((item) => item.id === acao.livroId);
        if (livro?.status !== 'pending_confirmation') return state;
        const livros = trocar(state.livros, livro.id, {
          status: 'uploaded',
          custoConfirmado: true,
          ordemFila: state.proximoNumero,
        });
        const confirmado = abrir(
          { ...state, livros, proximoNumero: state.proximoNumero + 1 },
          livro.id,
        );
        return { ...confirmado, anuncio: `Custo confirmado. ${rotuloStatus('uploaded')}.` };
      }
      case 'pedirDeletar':
        return { ...state, dialogo: { tipo: 'deletar', livroId: acao.livroId } };
      case 'deletar':
        return deletar(state);
      case 'fecharDialogo':
        return { ...state, dialogo: null };
      case 'retomar':
        return player?.retomar
          ? tocarTrecho(state, player.retomar.trecho, player.retomar.ms)
          : state;
      case 'comecarDoInicio':
        return tocarTrecho(state, 0);
      case 'alternarPlay':
        if (!player || player.trecho === null) return state;
        // Depois do fim, play recomeça o último trecho, como o <audio> faz.
        if (player.esperando) return tocarTrecho(state, player.trecho);
        return comPlayer(state, { ...player, tocando: !player.tocando });
      case 'anterior':
        if (!player || player.trecho === null) return state;
        return tocarTrecho(
          state,
          player.ms > REINICIA_TRECHO_MS ? player.trecho : Math.max(0, player.trecho - 1),
        );
      case 'proximo':
        return player && player.trecho !== null ? tocarTrecho(state, player.trecho + 1) : state;
      case 'pular':
        return player && player.trecho !== null
          ? pularPara(state, posicaoNoLivro(player) + acao.ms)
          : state;
      case 'buscar':
        return pularPara(state, acao.ms);
      case 'tocarCapitulo': {
        const livro = livroAberto(state);
        return livro ? tocarTrecho(state, primeiroTrecho(livro.capitulos, acao.indice)) : state;
      }
      case 'mudarVelocidade':
        return { ...state, velocidade: acao.velocidade };
      case 'relogio':
        return avancarRelogio(state, acao.ms);
      case 'cicloWorker':
        return cicloWorker(state);
    }
  };
}
