import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { DipdvPrototype } from './DipdvPrototype';

// O jsdom não aplica o CSS: a versão de tela larga e a de celular existem juntas no DOM.
// Na região, o total aparece na aba, no subtotal e no total.
const painel = () => within(screen.getByRole('region', { name: 'Comanda' }));
const menu = (name: string) =>
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Menu do DiPDV' })).getByRole('button', {
      name: new RegExp(`^${name}`),
    }),
  );
const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

describe('DipdvPrototype', () => {
  beforeEach(() => {
    render(<DipdvPrototype aviso={{ tipo: 'privado' }} contatoHref="/#contato" />);
  });

  it('lança um item, recebe em dinheiro com troco e a venda aparece no caixa', () => {
    const { fetchMock } = installNetworkGuard();
    usar(/^Adicionar Café coado/);
    expect(painel().getAllByText('R$ 96,80')).toHaveLength(3);

    fireEvent.click(painel().getByRole('button', { name: 'Fechar comanda' }));
    const pagamento = within(screen.getByRole('dialog', { name: 'Fechar comanda' }));
    fireEvent.click(pagamento.getByRole('button', { name: 'Dinheiro' }));
    const confirmar = pagamento.getByRole('button', { name: 'Confirmar pagamento' });
    const recebido = pagamento.getByLabelText('Valor recebido');
    fireEvent.change(recebido, { target: { value: '9000' } });
    expect(confirmar).toBeDisabled();
    fireEvent.change(recebido, { target: { value: '10000' } });
    expect(pagamento.getByText('R$ 3,20')).toBeVisible();

    fireEvent.click(confirmar);
    usar('Confirmar');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByText('Pagamento concluído')).toBeVisible();
    expect(painel().getByText('Nenhuma comanda selecionada')).toBeVisible();

    menu('Caixa');
    expect(screen.getByTestId('esperado')).toHaveTextContent('R$ 689,30');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('Comandas filtra por tipo e abre a comanda escolhida no PDV', () => {
    menu('Comandas');
    usar('Delivery (1)');
    expect(screen.queryByRole('button', { name: 'Abrir Mesa 2' })).toBeNull();
    usar('Abrir Entrega 31');
    expect(painel().getByRole('heading', { name: 'Entrega 31' })).toBeVisible();
  });

  it('Esc fecha o modal e devolve o foco', () => {
    const abrir = painel().getByRole('button', { name: 'Fechar comanda' });
    abrir.focus();
    fireEvent.click(abrir);
    const dialogo = screen.getByRole('dialog');
    expect(dialogo).toContainElement(document.activeElement as HTMLElement);
    fireEvent.keyDown(document.activeElement ?? dialogo, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(abrir).toHaveFocus();
  });

  it('com comandas abertas, o caixa não fecha', () => {
    menu('Caixa');
    usar('Fechar caixa');
    expect(screen.getByText('Existem 6 comanda(s) aberta(s)')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Confirmar fechamento' })).toBeNull();
  });

  it('Reiniciar volta ao estado inicial', () => {
    usar(/^Adicionar Misto quente/);
    menu('Comandas');
    usar('Reiniciar');
    expect(painel().getAllByText('R$ 91,30')).toHaveLength(3);
  });
});
