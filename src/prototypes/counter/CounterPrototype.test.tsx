import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { installNetworkGuard } from '../../test/network-guard';
import { CounterPrototype } from './CounterPrototype';

const AVISO = { aviso: { tipo: 'privado' }, contatoHref: '/#contato' } as const;

describe('CounterPrototype (exemplo mínimo)', () => {
  it('Reiniciar volta o contador ao estado inicial (CA-09)', () => {
    render(<CounterPrototype {...AVISO} />);
    const count = () => screen.getByTestId('count').textContent;

    expect(count()).toBe('0');
    fireEvent.click(screen.getByRole('button', { name: '+1' }));
    fireEvent.click(screen.getByRole('button', { name: '+1' }));
    expect(count()).toBe('2');

    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(count()).toBe('0');
  });

  it('é usável pelo teclado: todos os controles são botões habilitados (CA-13)', () => {
    render(<CounterPrototype {...AVISO} />);
    for (const name of ['+1', '-1', 'Reiniciar', 'Sobre: Validação de domínio']) {
      const button = screen.getByRole('button', { name });
      expect(button.tagName).toBe('BUTTON');
      expect(button).toBeEnabled();
    }
  });

  it('usa o aviso e o InfoTip uma vez cada, como referência (T-20)', () => {
    render(<CounterPrototype {...AVISO} />);
    expect(screen.getAllByText(/^Você está em um protótipo\./)).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: /^Sobre: / })).toHaveLength(1);
  });

  it('não faz nenhuma requisição de rede durante o uso (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    render(<CounterPrototype {...AVISO} />);

    fireEvent.click(screen.getByRole('button', { name: '+1' }));
    fireEvent.click(screen.getByRole('button', { name: '-1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Sobre: Validação de domínio' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
