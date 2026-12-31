import { describe, expect, it } from 'vitest';
import {
  calcularFrete,
  carregadoKg,
  criarEstado,
  filtrarFretes,
  mascarar,
  parseTon,
  reducer,
  resumir,
  saldoDisponivelKg,
  type DadosCarregamento,
} from './domain';
import { carregamentoExemplo, DADOS_INICIAIS, HOJE } from './fixtures';

const inicial = criarEstado(DADOS_INICIAIS);
const carga = (pesoKg: number): DadosCarregamento => ({
  ...carregamentoExemplo(DADOS_INICIAIS.fretes[0]),
  pesoKg,
});

describe('saldo do frete', () => {
  it('novo carregamento desconta do saldo', () => {
    const antes = saldoDisponivelKg(inicial, 1);
    const depois = reducer(inicial, {
      type: 'salvar-carregamento',
      freteId: 1,
      dados: carga(37_000),
    });
    expect(saldoDisponivelKg(depois, 1)).toBe(antes - 37_000);
    expect(depois.tela).toEqual({ nome: 'carregamentos', freteId: 1 });
  });

  it('aceita o saldo exato e recusa um quilo a mais ou peso zero', () => {
    const saldo = saldoDisponivelKg(inicial, 1);
    const salvar = (kg: number) =>
      reducer(inicial, { type: 'salvar-carregamento', freteId: 1, dados: carga(kg) });
    expect(saldoDisponivelKg(salvar(saldo), 1)).toBe(0);
    for (const kg of [saldo + 1, 0]) {
      expect(salvar(kg).carregamentos).toBe(inicial.carregamentos);
      expect(salvar(kg).dialogo?.tipo).toBe('alerta');
    }
  });

  it('na edição, o peso anterior volta para o saldo antes da conferência', () => {
    const atual = inicial.carregamentos.find((c) => c.freteId === 1);
    if (!atual) throw new Error('fixture sem carregamento');
    const maximo = saldoDisponivelKg(inicial, 1) + atual.pesoKg;
    const depois = reducer(inicial, {
      type: 'salvar-carregamento',
      freteId: 1,
      id: atual.id,
      dados: carga(maximo),
    });
    expect(depois.carregamentos).toHaveLength(inicial.carregamentos.length);
    expect(saldoDisponivelKg(depois, 1)).toBe(0);
  });

  it('excluir devolve o peso ao saldo', () => {
    const atual = inicial.carregamentos[0];
    if (!atual) throw new Error('fixture sem carregamento');
    const pedido = reducer(inicial, {
      type: 'dialogo',
      dialogo: { tipo: 'excluir-carregamento', id: atual.id },
    });
    const depois = reducer(pedido, { type: 'confirmar-exclusao' });
    expect(carregadoKg(depois, 1)).toBe(carregadoKg(inicial, 1) - atual.pesoKg);
  });

  it('nenhum frete de exemplo passa do liberado', () => {
    for (const f of inicial.fretes) {
      expect(carregadoKg(inicial, f.id)).toBeLessThanOrEqual(f.liberadoKg);
    }
  });
});

describe('filtros e números', () => {
  it('combina busca e centro de custo', () => {
    const achados = filtrarFretes(inicial, 'verga', 'ferro');
    expect(achados.map((l) => l.frete.pedido)).toEqual(['4508', '4388']);
    expect(filtrarFretes(inicial, 'verga', 'porto-sul')).toEqual([]);
  });

  it('lê e mascara pesos e valores', () => {
    expect(parseTon('1.200,5')).toBe(1_200_500);
    expect(parseTon('abc')).toBeNull();
    expect(mascarar('37000', 3)).toBe('37,000');
    expect(mascarar('18500', 2)).toBe('185,00');
  });
});

describe('calculadora de frete', () => {
  it('desconta o pedágio e 1,8% de seguro no adiantamento', () => {
    // 185,00 × 37 t = 6.845,00; menos 370,00 = 6.475,00; × 80% × 0,982 = 5.086,76
    expect(calcularFrete(18_500, 37_000, 37_000, 80)).toEqual({
      unitario: 17_500,
      total: 647_500,
      adiantamento: 508_676,
    });
  });
});

describe('dashboard', () => {
  it('projeta o mês pelo ritmo até hoje e filtra por estado', () => {
    const r = resumir(inicial, 'atual', 'todos', HOJE);
    expect(r.projecao).toBe(Math.round((4270 / 18) * 31));
    expect(r.produtos[0]).toEqual({ nome: 'KCl', valor: 1200 });
    expect(resumir(inicial, 'atual', 'RS', HOJE).estados).toEqual([{ nome: 'RS', valor: 208 }]);
  });
});
