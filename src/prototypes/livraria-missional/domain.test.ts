import { describe, expect, it } from 'vitest';
import {
  acharConsignacao,
  acharLivro,
  acharStand,
  erroNaTransferencia,
  estoqueDoStand,
  livrariaReducer,
  type LivrariaAction,
  type LivrariaState,
} from './domain';
import { INITIAL_LIVRARIA } from './fixtures';

const rodar = (...acoes: LivrariaAction[]) => acoes.reduce(livrariaReducer, INITIAL_LIVRARIA);
const deposito = (state: LivrariaState, id: string) => acharLivro(state, id)?.deposito;
const transferir = (itens: [string, number][]): LivrariaAction => ({
  type: 'transferir',
  standId: 'lago',
  retorno: '2026-12-05',
  itens: itens.map(([livroId, quantidade]) => ({ livroId, quantidade })),
});
const contar = (livroId: string, valor: string): LivrariaAction => ({
  type: 'contar',
  livroId,
  valor,
});

describe('transferência', () => {
  it('tira do depósito, abre a consignação e guarda o preço do dia', () => {
    const state = rodar(transferir([['farol', 10]]));
    expect(deposito(state, 'farol')).toBe(76);
    expect(state.consignacoes[0]).toMatchObject({
      status: 'OPEN',
      itens: [{ livroId: 'farol', enviado: 10, precoNaTransferencia: 3990 }],
    });
    expect(estoqueDoStand(state, 'lago')).toMatchObject([{ quantidade: 10 }]);
  });

  it('recusa tudo quando um dos livros não tem estoque', () => {
    const itens = [
      { livroId: 'farol', quantidade: 10 },
      { livroId: 'cartas', quantidade: 12 },
    ];
    expect(erroNaTransferencia(INITIAL_LIVRARIA, itens, '2026-12-05')).toBe(
      'Estoque insuficiente para "Cartas ao Vento Sul": disponível 9, solicitado 12',
    );
    expect(
      rodar(
        transferir([
          ['farol', 10],
          ['cartas', 12],
        ]),
      ),
    ).toBe(INITIAL_LIVRARIA);
  });
});

describe('correção de itens', () => {
  it('ajusta o depósito e cancela a consignação ao remover o último item', () => {
    const aberta = rodar(transferir([['farol', 10]]));
    const alvo = {
      id: aberta.consignacoes[0]?.id ?? '',
      livroId: 'farol',
      motivo: 'Contei errado',
    };
    const corrigida = livrariaReducer(aberta, { type: 'corrigirItem', ...alvo, quantidade: 4 });
    expect(deposito(corrigida, 'farol')).toBe(82);

    const removida = livrariaReducer(corrigida, { type: 'removerItem', ...alvo });
    expect(deposito(removida, 'farol')).toBe(86);
    expect(acharConsignacao(removida, alvo.id)).toMatchObject({ status: 'CANCELLED', itens: [] });
  });

  it('não mexe em item que já teve venda nem aceita remoção sem motivo', () => {
    const base = { type: 'removerItem', id: 'b41f07c2' } as const;
    expect(rodar({ ...base, livroId: 'farol', motivo: 'Teste' })).toBe(INITIAL_LIVRARIA);
    expect(rodar({ ...base, livroId: 'mesa', motivo: ' ' })).toBe(INITIAL_LIVRARIA);
  });
});

describe('venda', () => {
  it('usa o preço de hoje e preserva o preço da transferência', () => {
    const state = rodar(
      { type: 'trocarStandDoCarrinho', standId: 'colina' },
      { type: 'mudarCarrinho', livroId: 'cartas', quantidade: 2 },
      { type: 'vender' },
    );
    expect(state.vendasHoje).toEqual({ pedidos: 1, total: 6980 });
    expect(acharConsignacao(state, 'b41f07c2')?.itens[1]).toMatchObject({
      vendido: 11,
      precoNaTransferencia: 2990,
      receita: 9 * 2990 + 2 * 3490,
    });
  });

  it('limita o carrinho ao que está no stand', () => {
    const state = rodar({ type: 'mudarCarrinho', livroId: 'jardim', quantidade: 99 });
    expect(state.carrinho.itens).toEqual([{ livroId: 'jardim', quantidade: 8 }]);
  });
});

describe('conferência e acerto', () => {
  const iniciar: LivrariaAction = { type: 'iniciarConferencia', id: '7ae2d95b' };
  const enviar: LivrariaAction = { type: 'enviarConferencia' };

  it('só começa com o stand encerrado', () => {
    expect(rodar({ type: 'iniciarConferencia', id: 'b41f07c2' }).conferencia).toBeNull();
    expect(rodar(iniciar).conferencia).not.toBeNull();
  });

  it('trata vazio como pendente e recusa excesso sem revelar o limite', () => {
    expect(rodar(iniciar, enviar).conferencia?.erro?.texto).toBe('Item pendente de conferência');
    for (const valor of ['8', '-1', '1,5']) {
      const erro = rodar(iniciar, contar('caminho', valor), enviar).conferencia?.erro;
      expect(erro).toEqual({ livroId: 'caminho', texto: 'Quantidade retornada inválida' });
    }
  });

  it('devolve ao depósito, exige o recebimento e fecha o acerto com as vendas', () => {
    const fechar: LivrariaAction = { type: 'fecharAcerto', id: '7ae2d95b' };
    expect(rodar(fechar)).toBe(INITIAL_LIVRARIA);

    const state = rodar(
      iniciar,
      contar('caminho', '7'),
      contar('farol', '5'),
      contar('infancia', '0'),
      enviar,
      fechar,
    );
    expect(deposito(state, 'caminho')).toBe(62);
    expect(deposito(state, 'infancia')).toBe(12);
    expect(acharConsignacao(state, '7ae2d95b')).toMatchObject({
      status: 'CLOSED',
      recebimento: 'PR-2026-000022',
      acerto: { numero: 'ACT-2026-000020', unidades: 30, total: 108_680 },
    });
    expect(acharStand(state, 'aurora')?.status).toBe('SETTLED');
  });
});
