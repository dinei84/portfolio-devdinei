import { sumCents } from '../../lib/money';
import { AGORA, CAIXA, CATEGORIAS, COMANDAS, PRODUTOS } from './fixtures';
import type { NomeIcone } from './icons';

/** Regras do PDV, sem React: dinheiro em centavos inteiros e nenhum acesso a relógio ou sorteio. */

export type TipoComanda = 'TABLE' | 'COUNTER' | 'DELIVERY';
export type Metodo = 'PIX' | 'CASH';
export type TipoMovimento = 'SUPPLY' | 'BLEEDING';
export type Tela = 'pdv' | 'comandas' | 'caixa';

export interface Categoria {
  id: string;
  nome: string;
  icone: NomeIcone;
  /** A posição define a cor da categoria, como no app. */
  posicao: number;
}
export interface Produto {
  id: string;
  nome: string;
  categoria: string;
  preco: number;
  estoque: number;
}
export interface Item {
  produto: string;
  quantidade: number;
  /** Preço no momento do lançamento. */
  preco: number;
}
export interface Comanda {
  id: string;
  numero: string;
  nome: string | null;
  tipo: TipoComanda | null;
  minutos: number;
  itens: readonly Item[];
}
export interface Movimento {
  id: number;
  tipo: TipoMovimento;
  hora: string;
  descricao: string;
  valor: number;
}
export interface Caixa {
  abertoAs: string;
  minutos: number;
  abertura: number;
  dinheiro: number;
  pix: number;
  movimentos: readonly Movimento[];
}

export type Dialogo =
  | { nome: 'nova'; erro?: string }
  | { nome: 'pagar' }
  | { nome: 'cancelar'; comanda: string }
  | { nome: 'movimento'; tipo: TipoMovimento }
  | { nome: 'fechar-caixa' }
  | { nome: 'abrir-caixa' };

interface Interface {
  tela: Tela;
  busca: string;
  categoria: string | null;
  tipo: TipoComanda | null;
  menuRecolhido: boolean;
  folhaAberta: boolean;
  dialogo: Dialogo | null;
}

export interface Estado extends Interface {
  produtos: readonly Produto[];
  comandas: readonly Comanda[];
  ativa: string | null;
  caixa: Caixa | null;
  proximo: number;
  aviso: { id: number; tipo: 'sucesso' | 'alerta'; texto: string } | null;
}

export type Acao =
  | { type: 'ui'; mudar: Partial<Interface> }
  | { type: 'selecionar'; comanda: string }
  | { type: 'adicionar'; produto: string }
  | { type: 'quantidade'; produto: string; delta: 1 | -1 }
  | { type: 'remover'; produto: string }
  | { type: 'criar'; nome: string; tipo: TipoComanda | null }
  | { type: 'cancelar'; comanda: string }
  | { type: 'pagar'; metodo: Metodo; recebido: number }
  | { type: 'movimento'; tipo: TipoMovimento; valor: number; descricao: string }
  | { type: 'fechar-caixa' }
  | { type: 'abrir-caixa'; abertura: number }
  | { type: 'dispensar-aviso'; id: number }
  | { type: 'reset' };

export const ESTADO_INICIAL: Estado = {
  tela: 'pdv',
  busca: '',
  categoria: null,
  tipo: null,
  menuRecolhido: false,
  folhaAberta: false,
  dialogo: null,
  produtos: PRODUTOS,
  comandas: COMANDAS,
  ativa: 'c5',
  caixa: CAIXA,
  proximo: 419,
  aviso: null,
};

export const ROTULO_TIPO: Record<TipoComanda, string> = {
  TABLE: 'Mesa',
  COUNTER: 'Balcão',
  DELIVERY: 'Delivery',
};

export const totalDe = (comanda: Comanda): number =>
  sumCents(...comanda.itens.map((item) => item.preco * item.quantidade));

export function nomeDe({ nome, tipo, numero }: Comanda): string {
  return nome ?? `${tipo ? ROTULO_TIPO[tipo] : 'Anônimo'} #${numero}`;
}

export function tempoDe(minutos: number): string {
  if (minutos < 1) return 'agora';
  if (minutos < 60) return `${minutos} min`;
  const resto = minutos % 60;
  return `${Math.floor(minutos / 60)}h${resto ? ` ${resto}m` : ''}`;
}

export const contar = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export const comandaAtiva = (estado: Estado) =>
  estado.comandas.find((comanda) => comanda.id === estado.ativa) ?? null;

function achar<T extends { id: string }>(lista: readonly T[], id: string): T {
  const achado = lista.find((algo) => algo.id === id);
  if (!achado) throw new Error(`DiPDV: "${id}" não existe nas fixtures.`);
  return achado;
}

export const produtoDe = (id: string) => achar(PRODUTOS, id);
export const categoriaDe = (id: string) => achar(CATEGORIAS, id);

export function produtosVisiveis({ produtos, busca, categoria }: Estado): readonly Produto[] {
  const termo = busca.trim().toLowerCase();
  return produtos.filter(
    (produto) =>
      (!categoria || produto.categoria === categoria) && produto.nome.toLowerCase().includes(termo),
  );
}

/** Troco de um pagamento em dinheiro. `null` quando o valor recebido não cobre o total. */
export function trocoDe(total: number, recebido: number): number | null {
  return recebido >= total ? recebido - total : null;
}

export function resumoCaixa(caixa: Caixa) {
  const somar = (tipo: TipoMovimento) =>
    sumCents(...caixa.movimentos.filter((m) => m.tipo === tipo).map((m) => m.valor));
  const suprimentos = somar('SUPPLY');
  const sangrias = somar('BLEEDING');
  return {
    suprimentos,
    sangrias,
    esperado: caixa.abertura + suprimentos - sangrias + caixa.dinheiro,
  };
}

function avisar(estado: Estado, texto: string, tipo: 'sucesso' | 'alerta' = 'sucesso'): Estado {
  return { ...estado, aviso: { id: (estado.aviso?.id ?? 0) + 1, tipo, texto } };
}

function mudarItens(estado: Estado, mudar: (itens: readonly Item[]) => readonly Item[]): Estado {
  return {
    ...estado,
    comandas: estado.comandas.map((comanda) =>
      comanda.id === estado.ativa ? { ...comanda, itens: mudar(comanda.itens) } : comanda,
    ),
  };
}

const somarQuantidade = (itens: readonly Item[], produto: string, delta: number) =>
  itens.map((item) =>
    item.produto === produto ? { ...item, quantidade: Math.max(1, item.quantidade + delta) } : item,
  );

/** Tira a comanda da lista de abertas; se era a ativa, nenhuma fica selecionada. */
function retirar(estado: Estado, id: string): Estado {
  return {
    ...estado,
    comandas: estado.comandas.filter((comanda) => comanda.id !== id),
    ativa: estado.ativa === id ? null : estado.ativa,
    folhaAberta: false,
    dialogo: null,
  };
}

export function reducer(estado: Estado, acao: Acao): Estado {
  switch (acao.type) {
    case 'ui':
      return { ...estado, ...acao.mudar };

    case 'selecionar':
      return { ...estado, ativa: acao.comanda, tela: 'pdv' };

    case 'adicionar': {
      const comanda = comandaAtiva(estado);
      if (!comanda) return avisar(estado, 'Nenhuma comanda selecionada', 'alerta');
      const { nome, preco } = produtoDe(acao.produto);
      if (comanda.itens.some((item) => item.produto === acao.produto)) {
        const mudado = mudarItens(estado, (itens) => somarQuantidade(itens, acao.produto, 1));
        return avisar(mudado, `${nome} - quantidade aumentada`);
      }
      const novo = { produto: acao.produto, quantidade: 1, preco };
      return avisar(
        mudarItens(estado, (itens) => [...itens, novo]),
        `${nome} adicionado`,
      );
    }

    case 'quantidade':
      return mudarItens(estado, (itens) => somarQuantidade(itens, acao.produto, acao.delta));

    case 'remover':
      return mudarItens(estado, (itens) => itens.filter((item) => item.produto !== acao.produto));

    case 'criar': {
      if (!estado.caixa) return estado;
      const nome = acao.nome.trim() || null;
      if (nome && estado.comandas.some((c) => c.nome?.toLowerCase() === nome.toLowerCase())) {
        const erro = `Já existe um pedido aberto com o identificador: ${nome}`;
        return { ...estado, dialogo: { nome: 'nova', erro } };
      }
      const nova: Comanda = {
        id: `c${estado.proximo}`,
        numero: String(estado.proximo).padStart(4, '0'),
        nome,
        tipo: acao.tipo,
        minutos: 0,
        itens: [],
      };
      return {
        ...estado,
        comandas: [nova, ...estado.comandas],
        ativa: nova.id,
        proximo: estado.proximo + 1,
        tela: 'pdv',
        dialogo: null,
      };
    }

    case 'cancelar':
      return avisar(retirar(estado, acao.comanda), 'Comanda cancelada com sucesso');

    case 'pagar': {
      const comanda = comandaAtiva(estado);
      const { caixa } = estado;
      if (!comanda || !caixa || comanda.itens.length === 0) return estado;
      const total = totalDe(comanda);
      if (acao.metodo === 'CASH' && trocoDe(total, acao.recebido) === null) return estado;
      const campo = acao.metodo === 'CASH' ? 'dinheiro' : 'pix';
      const pago: Estado = {
        ...retirar(estado, comanda.id),
        caixa: { ...caixa, [campo]: caixa[campo] + total },
        // O estoque só baixa com a venda paga.
        produtos: estado.produtos.map((produto) => {
          const item = comanda.itens.find(({ produto: id }) => id === produto.id);
          if (!item) return produto;
          return { ...produto, estoque: Math.max(0, produto.estoque - item.quantidade) };
        }),
      };
      return avisar(pago, 'Pagamento concluído');
    }

    case 'movimento': {
      const { caixa } = estado;
      const descricao = acao.descricao.trim();
      if (!caixa || acao.valor <= 0 || !descricao) return estado;
      const movimento: Movimento = {
        id: Math.max(0, ...caixa.movimentos.map((m) => m.id)) + 1,
        tipo: acao.tipo,
        hora: AGORA,
        descricao,
        valor: acao.valor,
      };
      return avisar(
        {
          ...estado,
          dialogo: null,
          caixa: { ...caixa, movimentos: [movimento, ...caixa.movimentos] },
        },
        acao.tipo === 'SUPPLY'
          ? 'Suprimento registrado com sucesso'
          : 'Sangria registrada com sucesso',
      );
    }

    case 'fechar-caixa':
      if (!estado.caixa || estado.comandas.length > 0) return estado;
      return avisar({ ...estado, caixa: null, dialogo: null }, 'Caixa fechado com sucesso');

    case 'abrir-caixa':
      if (estado.caixa) return estado;
      return avisar(
        {
          ...estado,
          dialogo: null,
          caixa: {
            abertoAs: AGORA,
            minutos: 0,
            abertura: acao.abertura,
            dinheiro: 0,
            pix: 0,
            movimentos: [],
          },
        },
        'Caixa aberto com sucesso',
      );

    case 'dispensar-aviso':
      return estado.aviso?.id === acao.id ? { ...estado, aviso: null } : estado;

    case 'reset':
      return ESTADO_INICIAL;
  }
}
