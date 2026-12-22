import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { DipdvPrototype } from './DipdvPrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const total = () => screen.getByTestId('total').textContent?.replace(/\s/g, ' ');
const fila = () =>
  within(screen.getByRole('region', { name: 'Fila' }))
    .getAllByRole('listitem')
    .map((li) => [
      li.getAttribute('data-pedido'),
      within(li).getByTestId('posicao').textContent?.replace('Posição ', ''),
    ]);
const INICIAL = [
  ['101', '1'],
  ['102', '2'],
  ['103', '3'],
];

describe('DipdvPrototype (T-11, CA-04)', () => {
  beforeEach(() => {
    render(<DipdvPrototype aviso={{ tipo: 'privado' }} contatoHref="/#contato" />);
  });

  it('adiciona 2 itens, envia à fila e reordena sem mexer nos outros', () => {
    usar(/^Adicionar Café coado/);
    usar(/^Adicionar Coxinha/);
    expect(total()).toBe('R$ 14,85');

    usar('Enviar à fila');
    expect(total()).toBe('R$ 0,00');
    expect(screen.getByText('Pedido 104 enviado à fila.')).toBeVisible();
    expect(fila()).toEqual([...INICIAL, ['104', '4']]);

    usar('Subir pedido 104');
    expect(fila()).toEqual([
      ['101', '1'],
      ['102', '2'],
      ['104', '2,5'],
      ['103', '3'],
    ]);
    expect(screen.getByText(/\(era 4\)/)).toBeVisible();
    expect(screen.getByTestId('mensagem')).toHaveTextContent(
      'Pedido 104 agora é o 3º da fila, na posição 2,5. Os outros não mudaram de posição.',
    );
  });

  it('nas pontas e com a comanda vazia, o botão avisa que está indisponível e segue focável', () => {
    for (const name of ['Subir pedido 101', 'Descer pedido 103', 'Enviar à fila']) {
      const button = screen.getByRole('button', { name });
      expect(button).toHaveAttribute('aria-disabled', 'true');
      expect(button).toBeEnabled();
      fireEvent.click(button);
    }
    expect(fila()).toEqual(INICIAL);
    expect(screen.getByRole('button', { name: 'Subir pedido 102' })).toHaveAttribute(
      'aria-disabled',
      'false',
    );
  });

  it.each([
    ['Subir pedido 101', 'O pedido 101 já é o primeiro da fila.'],
    ['Descer pedido 103', 'O pedido 103 já é o último da fila.'],
    ['Enviar à fila', 'A comanda está vazia. Adicione um item antes de enviar.'],
  ])('repetir "%s" anuncia cada tentativa ao leitor de tela', (name, aviso) => {
    const regioes = within(screen.getByTestId('mensagem')).getAllByRole('status');
    const textos = () => regioes.map((regiao) => regiao.textContent);
    expect(textos()).toEqual(['', '']);
    // O texto entra numa região que estava vazia: é essa mudança que o leitor de tela lê.
    for (const esperado of [
      [aviso, ''],
      ['', aviso],
      [aviso, ''],
    ]) {
      usar(name);
      expect(textos()).toEqual(esperado);
    }
  });

  it('Reiniciar volta ao estado inicial (CA-09)', () => {
    const inicio = screen.getByRole('group').textContent;
    usar(/^Adicionar Bolo/);
    usar('Enviar à fila');
    usar('Descer pedido 101');
    usar(/^Adicionar Pastel/);
    expect(fila()).not.toEqual(INICIAL);

    usar('Reiniciar');
    expect(fila()).toEqual(INICIAL);
    expect(total()).toBe('R$ 0,00');
    expect(screen.getByRole('group').textContent?.replace('Protótipo reiniciado', '')).toBe(
      inicio?.replace('Protótipo reiniciado', ''),
    );
  });

  it('os ícones "Fila" e "Total" explicam sem mudar a tela (CA-16)', () => {
    usar('Subir pedido 103');
    const antes = fila();
    usar('Sobre: Fila');
    expect(screen.getByText(/1,5 entre 1 e 2/)).toBeVisible();
    expect(fila()).toEqual(antes);
    usar('Sobre: Total');
    expect(screen.getByText(/soma centavos inteiros/)).toBeVisible();
    expect(screen.getAllByRole('button', { name: /^Sobre: / })).toHaveLength(2);
  });

  it('não faz nenhuma requisição durante o uso (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    for (const button of screen.getAllByRole('button')) fireEvent.click(button);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('não traz o que ficou de fora do vislumbre (CA-17)', () => {
    expect(screen.getByRole('group').textContent).not.toMatch(
      /imprimir|impressão|cupom|nota fiscal|gráfico|estoque|tenant/i,
    );
  });
});
