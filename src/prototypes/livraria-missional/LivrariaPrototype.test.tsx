import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { LivrariaPrototype } from './LivrariaPrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const digitar = (name: string | RegExp, value: string) =>
  fireEvent.change(screen.getByRole('textbox', { name }), { target: { value } });
const texto = (el: Element) => el.textContent?.replace(/\s/g, ' ') ?? '';
const linha = (id: string) => {
  const el = document.querySelector(`[data-remessa="${id}"], [data-titulo="${id}"]`);
  if (!el) throw new Error(`sem a linha ${id}`);
  return el as HTMLElement;
};
const regioes = () => within(screen.getByTestId('mensagem')).getAllByRole('status');
const aviso = () => texto(screen.getByTestId('mensagem'));
const transferirEVender = () => {
  digitar(/O Farol de Papel/, '10');
  usar('Transferir ao estande: O Farol de Papel');
  for (let i = 0; i < 3; i += 1) usar(/^Vender 1: O Farol/);
};

describe('LivrariaPrototype (T-12, CA-05)', () => {
  beforeEach(() => {
    render(<LivrariaPrototype aviso={{ tipo: 'privado' }} contatoHref="/#contato" />);
  });

  it('transfere 10, vende 3, conta 2 às cegas e fecha o acerto', () => {
    transferirEVender();
    expect(texto(linha('farol'))).toContain('30 no depósito');
    expect(texto(linha('farol-3990'))).toContain('R$ 39,90 congelado');
    expect(texto(linha('farol-3990'))).toContain('7 no estande · 3 vendidos');

    usar('Conferir devolução');
    const campo = screen.getByRole('textbox', { name: /^O Farol de Papel.*devolvidos/ });
    fireEvent.change(campo, { target: { value: '2' } });
    usar('Confirmar contagem');

    const acerto = texto(screen.getByTestId('acerto'));
    expect(acerto).toContain('3 vendidos × R$ 39,90R$ 119,70');
    expect(acerto).toContain('2 devolvidosde volta ao depósito');
    expect(acerto).toContain('5 em estoque no estandesem cobrança');
    expect(texto(screen.getByTestId('total'))).toBe('R$ 119,70');
    expect(texto(linha('farol'))).toContain('32 no depósito');

    usar('Fechar acerto');
    expect(screen.getByRole('heading', { name: 'Acerto fechado' })).toHaveFocus();
    expect(aviso()).toBe('Acerto fechado em R$ 119,70.');
    expect(texto(linha('farol-3990'))).toContain('5 no estande · 0 vendidos');
  });

  it('durante a contagem, a tela não mostra nem deixa deduzir o saldo do estande', () => {
    for (let i = 0; i < 4; i += 1) usar(/^Vender 1: Cartas/); // zera uma linha
    transferirEVender();
    usar('Conferir devolução');
    for (const situacao of screen.getAllByTestId('situacao')) {
      expect(situacao).toHaveTextContent('Saldo escondido');
    }
    for (const botao of screen.getAllByRole('button', { name: /^Vender 1/ })) {
      expect(botao).toHaveAttribute('aria-disabled', 'true');
    }
    expect(texto(screen.getByRole('region', { name: 'Estande' }))).not.toMatch(/\d no estande/);
    expect(aviso()).not.toMatch(/\d/);
    expect(screen.queryByTestId('acerto')).toBeNull();
  });

  it('nada na tela da contagem muda com o saldo, nem atributo, nem depois do erro', () => {
    // Vendas diferentes deixam saldos diferentes (10, 6 e 0); a tela tem de ser a mesma.
    const telas = [0, 4, 10].map((vendas) => {
      usar('Reiniciar');
      usar('Transferir ao estande: O Farol de Papel');
      for (let i = 0; i < vendas; i += 1) usar(/^Vender 1: O Farol/);
      usar('Conferir devolução');
      const antes = screen.getByRole('group').outerHTML;
      digitar(/^O Farol de Papel.*devolvidos/, '99');
      usar('Confirmar contagem');
      expect(screen.getByTestId('erro')).toBeVisible();
      return [antes, screen.getByRole('group').outerHTML];
    });
    expect(telas[1]).toEqual(telas[0]);
    expect(telas[2]).toEqual(telas[0]);
  });

  it('a segunda conferência começa sem o acerto anterior na tela e com os campos vazios', () => {
    transferirEVender();
    usar('Conferir devolução');
    digitar(/^Cartas.*devolvidos/, '1');
    digitar(/^O Farol.*devolvidos/, '2');
    usar('Confirmar contagem');
    usar('Fechar acerto');
    expect(screen.getByTestId('acerto')).toBeVisible();
    usar('Conferir devolução');
    expect(screen.queryByTestId('acerto')).toBeNull();
    const campos = screen.getAllByRole('textbox', { name: /devolvidos/ });
    expect(campos).toHaveLength(2);
    for (const campo of campos) expect(campo).toHaveValue('');
  });

  it('o erro da transferência some da tela quando a contagem começa', () => {
    digitar(/O Farol de Papel/, '41');
    usar('Transferir ao estande: O Farol de Papel');
    expect(screen.getByTestId('erro')).toBeVisible();
    usar('Conferir devolução');
    expect(screen.queryByTestId('erro')).toBeNull();
  });

  it('mostra na tela o motivo da pausa, da conferência até fechar o acerto', () => {
    const pausas = () =>
      ['Depósito', 'Estande'].map((name) =>
        within(screen.getByRole('region', { name })).queryByText('Em pausa até fechar o acerto.'),
      );
    expect(pausas()).toEqual([null, null]);
    for (const nome of ['Conferir devolução', 'Confirmar contagem']) {
      usar(nome);
      for (const pausa of pausas()) expect(pausa).toBeVisible();
    }
    usar('Fechar acerto');
    expect(pausas()).toEqual([null, null]);
  });

  it('o erro da contagem fica ao usar outro campo ou botão, sem puxar o foco de volta', () => {
    transferirEVender();
    usar('Conferir devolução');
    digitar(/^O Farol de Papel.*devolvidos/, '99');
    usar('Confirmar contagem');
    digitar(/^Cartas.*devolvidos/, '1');
    const vender = screen.getByRole('button', { name: /^Vender 1: O Farol/ });
    vender.focus();
    fireEvent.click(vender);
    expect(vender).toHaveFocus();
    expect(screen.getByTestId('erro')).toBeVisible();
    digitar(/^O Farol de Papel.*devolvidos/, '2');
    expect(screen.queryByTestId('erro')).toBeNull();
  });

  it('mostra a diferença entre o preço congelado e o catálogo de hoje', () => {
    expect(texto(linha('cartas-2990'))).toContain('R$ 29,90 congelado');
    expect(texto(linha('cartas-2990'))).toContain('Catálogo: R$ 34,90');
    usar('Transferir ao estande: Cartas ao Vento Sul');
    expect(texto(linha('cartas-3490'))).toContain('R$ 34,90 congelado');
    expect(texto(linha('cartas-3490'))).not.toContain('Catálogo');
  });

  it('no erro, o foco vai ao campo com a mensagem ligada a ele; digitar limpa o erro', () => {
    const campo = screen.getByRole('textbox', { name: /O Farol de Papel/ });
    digitar(/O Farol de Papel/, '41');
    usar('Transferir ao estande: O Farol de Papel');
    expect(campo).toHaveFocus();
    expect(campo).toBeInvalid();
    expect(campo).toHaveAccessibleDescription('Há só 40 exemplares no depósito.');
    digitar(/O Farol de Papel/, '4');
    expect(campo).toBeValid();
    expect(screen.queryByTestId('erro')).toBeNull();
  });

  it('o foco segue a etapa: primeiro campo da contagem, título do acerto', () => {
    usar('Conferir devolução');
    expect(screen.getByRole('textbox', { name: /^Cartas.*devolvidos/ })).toHaveFocus();
    usar('Confirmar contagem');
    expect(screen.getByRole('heading', { name: 'Acerto' })).toHaveFocus();
  });

  it('o aviso repetido entra na outra região, vazia, para ser lido de novo', () => {
    digitar(/O Farol de Papel/, '0');
    usar('Transferir ao estande: O Farol de Papel');
    const antes = regioes().map(texto);
    usar('Transferir ao estande: O Farol de Papel');
    const depois = regioes().map(texto);
    expect(antes.filter(Boolean)).toEqual(['Digite um número inteiro, a partir de 1.']);
    expect(depois).toEqual([...antes].reverse());
  });

  it('indisponível, o botão segue focável e explica o motivo ao ser usado', () => {
    usar('Conferir devolução');
    const vender = screen.getByRole('button', { name: /^Vender 1/ });
    expect(vender).toBeEnabled();
    fireEvent.click(vender);
    expect(aviso()).toBe('Termine a conferência e o acerto antes de transferir ou vender.');
  });

  it('os dois ícones explicam o preço congelado e a conferência às cegas (CA-16)', () => {
    for (const [nome, trecho] of [
      ['Preço congelado', 'continua com o preço da transferência'],
      ['Conferência às cegas', 'não vê quantos livros o sistema espera'],
    ]) {
      const icone = screen.getByRole('button', { name: `Sobre: ${nome}` });
      fireEvent.click(icone);
      expect(icone).toHaveAccessibleDescription(expect.stringContaining(trecho));
      fireEvent.click(icone);
    }
  });

  it('Reiniciar volta ao começo em qualquer etapa (CA-09)', () => {
    const tela = () => texto(document.body).replace('Protótipo reiniciado', '');
    const inicio = tela();
    transferirEVender();
    usar('Conferir devolução');
    usar('Reiniciar');
    expect(tela()).toBe(inicio);
    expect(screen.getByRole('textbox', { name: /O Farol de Papel/ })).toHaveValue('10');
  });

  it('o fluxo inteiro não faz nenhuma requisição (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    transferirEVender();
    for (const nome of ['Conferir devolução', 'Confirmar contagem', 'Fechar acerto', 'Reiniciar']) {
      usar(nome);
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('não traz o que ficou de fora do vislumbre (CA-17)', () => {
    expect(screen.getByRole('group').textContent).not.toMatch(
      /kit|igreja|fornecedor|recibo|pré-conta|pdf|editora|github/i,
    );
  });
});
