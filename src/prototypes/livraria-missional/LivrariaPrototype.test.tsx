import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { LivrariaPrototype } from './LivrariaPrototype';

const usar = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const ir = (name: string) =>
  fireEvent.click(within(screen.getByRole('navigation')).getByRole('button', { name }));
const digitar = (rotulo: string | RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });

function abastecer(quantidade: string) {
  ir('Stands');
  usar('Abastecer Feira da Primavera');
  fireEvent.focus(screen.getByLabelText('Buscar produto avulso'));
  usar(/O Farol de Papel/);
  digitar('Quantidade de O Farol de Papel', quantidade);
  digitar('Data prevista de devolução', '2026-12-05');
  usar('Confirmar Transferência');
}

describe('LivrariaPrototype', () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  beforeEach(() => {
    ({ fetchMock } = installNetworkGuard());
    render(<LivrariaPrototype aviso={{ tipo: 'privado' }} contatoHref="/#contato" />);
  });
  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });

  it('vai da transferência ao acerto sem usar a rede', () => {
    abastecer('10');
    ir('PDV / Caixa');
    usar(/^O Farol de Papel/);
    usar(/^O Farol de Papel/);
    usar('Finalizar venda');
    usar('Pix');
    usar('Confirmar venda');
    usar('Nova venda');

    ir('Stands');
    usar('Encerrar Feira da Primavera');
    usar('Confirmar');
    usar('Abrir consignação');
    usar('Iniciar conferência');

    // Às cegas: a tela não mostra enviado, vendido nem saldo.
    expect(screen.queryByRole('table', { name: 'Itens da consignação' })).toBeNull();
    digitar(/O Farol de Papel/, '99');
    usar('Enviar conferência');
    expect(screen.getByText('Quantidade retornada inválida')).toBeTruthy();
    digitar(/O Farol de Papel/, '8');
    usar('Enviar conferência');

    usar('Fechar acerto');
    const acerto = within(screen.getByRole('region', { name: 'Acerto' }));
    expect(acerto.getByText('ACT-2026-000020')).toBeTruthy();
    expect(acerto.getAllByText(/79,80/).length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mostra o erro de estoque, fecha a janela com Esc e devolve o foco', () => {
    ir('Stands');
    screen.getByRole('button', { name: 'Abastecer Feira da Primavera' }).focus();
    abastecer('500');
    expect(screen.getByText(/Estoque insuficiente para "O Farol de Papel"/)).toBeTruthy();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Abastecer Feira da Primavera');
  });

  it('volta ao início ao reiniciar', () => {
    abastecer('10');
    expect(screen.getByText(/Transferência confirmada/)).toBeTruthy();
    usar(/Reiniciar/);
    expect(screen.getByRole('heading', { name: 'Visão geral' })).toBeTruthy();
    ir('Consignações');
    expect(screen.queryByText('Feira da Primavera', { selector: 'td *, td, th' })).toBeNull();
  });
});
