import { describe, expect, it } from 'vitest';
import {
  comandaAtiva,
  ESTADO_INICIAL,
  produtosVisiveis,
  reducer,
  resumoCaixa,
  totalDe,
  trocoDe,
  type Acao,
  type Estado,
} from './domain';

const aplicar = (...acoes: Acao[]) => acoes.reduce(reducer, ESTADO_INICIAL);
const total = (estado: Estado) => {
  const comanda = comandaAtiva(estado);
  return comanda && totalDe(comanda);
};
const estoque = (estado: Estado, id: string) => estado.produtos.find((p) => p.id === id)?.estoque;

describe('comanda', () => {
  it('soma em centavos e junta o produto repetido na mesma linha', () => {
    expect(total(ESTADO_INICIAL)).toBe(9130);
    const estado = aplicar(
      { type: 'adicionar', produto: 'cafe' },
      { type: 'adicionar', produto: 'cafe' },
    );
    expect(comandaAtiva(estado)?.itens.at(-1)).toEqual({
      produto: 'cafe',
      quantidade: 2,
      preco: 550,
    });
    expect(total(estado)).toBe(10230);
  });

  it('não deixa a quantidade cair abaixo de 1', () => {
    const estado = aplicar({ type: 'quantidade', produto: 'batata', delta: -1 });
    expect(total(estado)).toBe(9130);
  });

  it('recusa identificador que já está aberto e aceita outro', () => {
    const repetida = aplicar({ type: 'criar', nome: ' mesa 5 ', tipo: 'TABLE' });
    expect(repetida.comandas).toBe(ESTADO_INICIAL.comandas);
    expect(repetida.dialogo).toMatchObject({ erro: expect.stringContaining('Já existe') });

    const nova = aplicar({ type: 'criar', nome: 'Mesa 9', tipo: 'TABLE' });
    expect(comandaAtiva(nova)).toMatchObject({ nome: 'Mesa 9', itens: [] });
  });

  it('sem comanda ativa, o produto não entra em lugar nenhum', () => {
    const estado = aplicar(
      { type: 'cancelar', comanda: 'c5' },
      { type: 'adicionar', produto: 'cafe' },
    );
    expect(estado.aviso?.tipo).toBe('alerta');
    expect(estado.comandas.every((c) => c.itens.every((i) => i.produto !== 'cafe'))).toBe(true);
  });
});

describe('pagamento e caixa', () => {
  it('dinheiro que não cobre o total é recusado; o troco não entra no caixa', () => {
    expect(trocoDe(9130, 9129)).toBeNull();
    expect(trocoDe(9130, 10000)).toBe(870);
    expect(aplicar({ type: 'pagar', metodo: 'CASH', recebido: 9129 })).toBe(ESTADO_INICIAL);

    const pago = aplicar({ type: 'pagar', metodo: 'CASH', recebido: 10000 });
    expect(pago.caixa?.dinheiro).toBe(51250 + 9130);
    expect(pago.ativa).toBeNull();
    expect(pago.comandas).toHaveLength(5);
    expect(estoque(pago, 'pudim')).toBe(8);
  });

  it('PIX entra nas vendas, mas não no dinheiro esperado em caixa', () => {
    const { caixa } = aplicar({ type: 'pagar', metodo: 'PIX', recebido: 0 });
    expect(caixa?.pix).toBe(91200 + 9130);
    expect(caixa && resumoCaixa(caixa).esperado).toBe(59250);
  });

  it('sangria reduz o esperado', () => {
    const { caixa } = aplicar({
      type: 'movimento',
      tipo: 'BLEEDING',
      valor: 1000,
      descricao: 'Cofre',
    });
    expect(caixa && resumoCaixa(caixa).esperado).toBe(58250);
  });

  it('só fecha o caixa sem comandas abertas', () => {
    expect(aplicar({ type: 'fechar-caixa' })).toBe(ESTADO_INICIAL);
    const cancelar = ESTADO_INICIAL.comandas.map(({ id }): Acao => ({
      type: 'cancelar',
      comanda: id,
    }));
    expect(aplicar(...cancelar, { type: 'fechar-caixa' }).caixa).toBeNull();
  });
});

it('a busca e a categoria filtram juntas', () => {
  const filtrar = (mudar: Partial<Estado>) =>
    produtosVisiveis({ ...ESTADO_INICIAL, ...mudar }).map((p) => p.id);
  expect(filtrar({ busca: 'X-' })).toEqual(['x-bacon', 'x-salada']);
  expect(filtrar({ busca: 'x-', categoria: 'doces' })).toEqual([]);
});
