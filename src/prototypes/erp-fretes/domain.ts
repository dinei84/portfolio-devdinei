import { toCents } from '../../lib/money';

/** Pesos em quilos inteiros e dinheiro em centavos inteiros; a tela mostra toneladas e reais. */
export type CentroCusto = 'ferro' | 'fertilizante' | 'porto-sul' | 'porto-norte';

export const CENTROS: Readonly<Record<CentroCusto, string>> = {
  ferro: 'Ferro',
  fertilizante: 'Fertilizante',
  'porto-sul': 'Porto Sul',
  'porto-norte': 'Porto Norte',
};

export const EMISSORES = Array.from({ length: 9 }, (_, i) => `Usuario 0${i + 1}`);

export interface DadosFrete {
  data: string;
  centro: CentroCusto;
  cliente: string;
  representante: string;
  expedidor: string;
  cnpj: string;
  ie: string;
  telefone: string;
  destinatario: string;
  recebedor: string;
  destino: string;
  estado: string;
  destinotroca: string;
  pedido: string;
  produto: string;
  embalagem: string;
  liberadoKg: number;
  /** Centavos por tonelada. */
  freteEmpresa: number;
  freteMotorista: number;
  operacao: string;
  lote: string;
  localizacao: string;
  observacao: string;
}
export interface Frete extends DadosFrete {
  id: number;
}

export interface DadosCarregamento {
  dataoc: string;
  placa: string;
  motorista: string;
  tipoVeiculo: string;
  pesoKg: number;
  freteMotorista: number;
  emissor: string;
  dataManifesto: string;
  cte: string;
  dataEntrega: string;
  nfe: string;
  telefone: string;
  observacao: string;
}
export interface Carregamento extends DadosCarregamento {
  id: number;
  freteId: number;
}

export type Tela =
  | { nome: 'fretes' }
  | { nome: 'frete-form'; freteId?: number }
  | { nome: 'carregamentos'; freteId: number }
  | { nome: 'carregamento-form'; freteId: number; carregamentoId?: number }
  | { nome: 'dashboard' }
  | { nome: 'calculadoras' }
  | { nome: 'calc-frete' };

export type Dialogo =
  | { tipo: 'alerta'; texto: string }
  | { tipo: 'excluir-frete'; id: number }
  | { tipo: 'excluir-carregamento'; id: number }
  | { tipo: 'detalhes'; id: number };

export interface Dados {
  fretes: readonly Frete[];
  carregamentos: readonly Carregamento[];
}
export interface Estado extends Dados {
  tela: Tela;
  dialogo: Dialogo | null;
  proximoId: number;
  /** Muda no "Reiniciar" para limpar também os campos em edição. */
  versao: number;
}

export type Acao =
  | { type: 'ir'; tela: Tela }
  | { type: 'dialogo'; dialogo: Dialogo | null }
  | { type: 'salvar-frete'; id?: number; dados: DadosFrete }
  | { type: 'salvar-carregamento'; freteId: number; id?: number; dados: DadosCarregamento }
  | { type: 'confirmar-exclusao' }
  | { type: 'reset'; inicial: Dados };

export function criarEstado(dados: Dados, versao = 0): Estado {
  return { ...dados, tela: { nome: 'fretes' }, dialogo: null, proximoId: 1000, versao };
}

// ---------- números ----------

export function formatTon(kg: number): string {
  return (kg / 1000).toLocaleString('pt-BR', {
    minimumFractionDigits: 3,
    maximumFractionDigits: 3,
  });
}

/** "1.200,5" vira 1200500 kg. Texto sem número vira `null`. */
export function parseTon(texto: string): number | null {
  const limpo = texto.replace(/[^\d,]/g, '').replace(',', '.');
  const valor = Number.parseFloat(limpo);
  return Number.isFinite(valor) ? Math.round(valor * 1000) : null;
}

/** "R$ 1.185,50" vira 118550 centavos. */
export function parseReais(texto: string): number {
  const valor = Number.parseFloat(texto.replace(/[^\d,]/g, '').replace(',', '.'));
  return Number.isFinite(valor) ? toCents(valor) : 0;
}

/** Máscara dos campos numéricos: só os dígitos contam, com casas decimais fixas. */
export function mascarar(texto: string, casas: 2 | 3): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 9);
  if (digitos === '') return '';
  return (Number(digitos) / 10 ** casas).toLocaleString('pt-BR', {
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  });
}

export function formatData(iso: string): string {
  const [ano, mes, dia] = iso.split('-');
  return ano && mes && dia ? `${dia}/${mes}/${ano.slice(-2)}` : 'N/A';
}

// ---------- saldo ----------

export function carregadoKg(dados: Dados, freteId: number): number {
  return dados.carregamentos
    .filter((c) => c.freteId === freteId)
    .reduce((total, c) => total + c.pesoKg, 0);
}

export function saldoKg(dados: Dados, frete: Frete): number {
  return Math.max(0, frete.liberadoKg - carregadoKg(dados, frete.id));
}

/** Na edição, o peso que o carregamento já ocupava volta para o saldo antes da conferência. */
export function saldoDisponivelKg(dados: Dados, freteId: number, carregamentoId?: number): number {
  const frete = dados.fretes.find((f) => f.id === freteId);
  if (!frete) return 0;
  const outros = dados.carregamentos.filter((c) => c.id !== carregamentoId);
  return saldoKg({ ...dados, carregamentos: outros }, frete);
}

const DIA = 86_400_000;
export function freteAntigo(data: string, hoje: string): boolean {
  return Math.floor((Date.parse(hoje) - Date.parse(data)) / DIA) > 30;
}

export interface LinhaFrete {
  frete: Frete;
  carregado: number;
  saldo: number;
}

export function filtrarFretes(dados: Dados, busca: string, centro: string): LinhaFrete[] {
  const termo = busca.trim().toLowerCase();
  return dados.fretes
    .map((frete) => ({
      frete,
      carregado: carregadoKg(dados, frete.id),
      saldo: saldoKg(dados, frete),
    }))
    .filter(({ frete: f, carregado, saldo }) => {
      const texto = [
        formatData(f.data),
        f.cliente,
        f.destino,
        f.pedido,
        f.produto,
        ...[f.liberadoKg, carregado, saldo].map(formatTon),
      ]
        .join(' ')
        .toLowerCase();
      return texto.includes(termo) && (centro === '' || f.centro === centro);
    })
    .sort((a, b) => b.frete.data.localeCompare(a.frete.data));
}

// ---------- reducer ----------

const alerta = (texto: string): Dialogo => ({ tipo: 'alerta', texto });

export function reducer(estado: Estado, acao: Acao): Estado {
  switch (acao.type) {
    case 'ir':
      return { ...estado, tela: acao.tela, dialogo: null };
    case 'dialogo':
      return { ...estado, dialogo: acao.dialogo };
    case 'reset':
      return criarEstado(acao.inicial, estado.versao + 1);

    case 'salvar-frete': {
      if (acao.dados.liberadoKg <= 0) {
        return { ...estado, dialogo: alerta('Quantidade total inválida!') };
      }
      const editando = acao.id !== undefined;
      const id = acao.id ?? estado.proximoId;
      const salvo: Frete = { ...acao.dados, id };
      return {
        ...estado,
        fretes: editando
          ? estado.fretes.map((f) => (f.id === id ? salvo : f))
          : [salvo, ...estado.fretes],
        proximoId: editando ? estado.proximoId : id + 1,
        tela: { nome: 'fretes' },
        dialogo: alerta(`Frete ${editando ? 'atualizado' : 'adicionado'} com sucesso!`),
      };
    }

    case 'salvar-carregamento': {
      const { dados, freteId } = acao;
      if (dados.pesoKg <= 0) return { ...estado, dialogo: alerta('Peso carregado inválido!') };
      const disponivel = saldoDisponivelKg(estado, freteId, acao.id);
      if (dados.pesoKg > disponivel) {
        return {
          ...estado,
          dialogo: alerta(`Saldo insuficiente! Disponível: ${formatTon(disponivel)} Ton`),
        };
      }
      const editando = acao.id !== undefined;
      const id = acao.id ?? estado.proximoId;
      const salvo: Carregamento = { ...dados, id, freteId };
      return {
        ...estado,
        carregamentos: editando
          ? estado.carregamentos.map((c) => (c.id === id ? salvo : c))
          : [salvo, ...estado.carregamentos],
        proximoId: editando ? estado.proximoId : id + 1,
        tela: { nome: 'carregamentos', freteId },
        dialogo: alerta('Carregamento salvo com sucesso!'),
      };
    }

    case 'confirmar-exclusao': {
      const alvo = estado.dialogo;
      if (alvo?.tipo === 'excluir-frete') {
        return {
          ...estado,
          fretes: estado.fretes.filter((f) => f.id !== alvo.id),
          carregamentos: estado.carregamentos.filter((c) => c.freteId !== alvo.id),
          dialogo: alerta('Frete excluído com sucesso!'),
        };
      }
      if (alvo?.tipo === 'excluir-carregamento') {
        return {
          ...estado,
          carregamentos: estado.carregamentos.filter((c) => c.id !== alvo.id),
          dialogo: alerta('Carregamento excluído com sucesso!'),
        };
      }
      return estado;
    }
  }
}

// ---------- calculadora de frete ----------

export interface ResultadoFrete {
  unitario: number;
  adiantamento: number;
  total: number;
}

/**
 * Fórmula do sistema: o pedágio sai do valor do frete, e o adiantamento é 70% ou 80%
 * do total, menos 1,8% de seguro. Conta em milésimos de centavo e arredonda só no fim.
 */
export function calcularFrete(
  valorPorTon: number,
  pedagio: number,
  pesoKg: number,
  porcentagem: 70 | 80,
): ResultadoFrete {
  const total = valorPorTon * pesoKg - pedagio * 1000;
  return {
    unitario: Math.round(total / pesoKg),
    adiantamento: Math.round((total * porcentagem * 982) / 100_000_000),
    total: Math.round(total / 1000),
  };
}

// ---------- dashboard ----------

export type Periodo = 'atual' | 'anterior' | 'ultimos3' | 'ultimos6';

function mesesAntes(data: string, hoje: string): number {
  const indice = (iso: string) => Number(iso.slice(0, 4)) * 12 + Number(iso.slice(5, 7));
  return indice(hoje) - indice(data);
}

export function noPeriodo(data: string, periodo: Periodo, hoje: string): boolean {
  const meses = mesesAntes(data, hoje);
  if (periodo === 'atual') return meses === 0;
  if (periodo === 'anterior') return meses === 1;
  return meses >= 0 && meses <= (periodo === 'ultimos3' ? 3 : 6) && data <= hoje;
}

export interface Ranking {
  emissor: string;
  ordens: number;
  totalKg: number;
}
export interface Item {
  nome: string;
  valor: number;
}
export interface Resumo {
  projecao: number;
  estados: Item[];
  produtos: Item[];
  clientes: Item[];
  emissores: Ranking[];
}

function top5(fretes: readonly Frete[], chave: 'produto' | 'cliente'): Item[] {
  const soma = new Map<string, number>();
  for (const f of fretes) soma.set(f[chave], (soma.get(f[chave]) ?? 0) + f.liberadoKg);
  return [...soma]
    .map(([nome, kg]) => ({ nome, valor: kg / 1000 }))
    .sort((a, b) => b.valor - a.valor)
    .slice(0, 5);
}

export function resumir(dados: Dados, periodo: Periodo, estado: string, hoje: string): Resumo {
  const doEstado = (f: Frete) => estado === 'todos' || f.estado === estado;
  const fretes = dados.fretes.filter((f) => doEstado(f) && noPeriodo(f.data, periodo, hoje));

  const totalKg = fretes.reduce((t, f) => t + f.liberadoKg, 0);
  const [ano = 0, mes = 1, dia = 1] = hoje.split('-').map(Number);
  const diasNoMes = new Date(Date.UTC(ano, mes, 0)).getUTCDate();

  const medias = new Map<string, { valor: number; kg: number }>();
  for (const f of fretes) {
    const m = medias.get(f.estado) ?? { valor: 0, kg: 0 };
    medias.set(f.estado, {
      valor: m.valor + f.freteEmpresa * f.liberadoKg,
      kg: m.kg + f.liberadoKg,
    });
  }

  // O ranking é sempre "do mês", como no sistema.
  const ids = new Set(dados.fretes.filter(doEstado).map((f) => f.id));
  const ranking = new Map<string, Ranking>();
  for (const c of dados.carregamentos) {
    if (!ids.has(c.freteId) || !noPeriodo(c.dataoc, 'atual', hoje)) continue;
    if (!noPeriodo(c.dataoc, periodo, hoje)) continue;
    const r = ranking.get(c.emissor) ?? { emissor: c.emissor, ordens: 0, totalKg: 0 };
    ranking.set(c.emissor, { ...r, ordens: r.ordens + 1, totalKg: r.totalKg + c.pesoKg });
  }

  return {
    projecao: Math.round((totalKg / 1000 / dia) * diasNoMes),
    estados: [...medias].map(([nome, m]) => ({ nome, valor: Math.round(m.valor / m.kg / 100) })),
    produtos: top5(fretes, 'produto'),
    clientes: top5(fretes, 'cliente'),
    emissores: [...ranking.values()].sort((a, b) => b.totalKg - a.totalKg),
  };
}
