import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { installNetworkGuard } from '../test/network-guard';
import { PrototypeShell } from './PrototypeShell';

describe('PrototypeShell (moldura RF3)', () => {
  it('mostra a legenda fixa e o botão Reiniciar', () => {
    render(
      <PrototypeShell onReset={() => {}}>
        <p>conteúdo</p>
      </PrototypeShell>,
    );
    expect(screen.getByText('Protótipo experimental, dados fictícios')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reiniciar' })).toBeInTheDocument();
  });

  it('é um grupo rotulado pela legenda (role=group + aria-labelledby)', () => {
    render(
      <PrototypeShell onReset={() => {}}>
        <p>conteúdo</p>
      </PrototypeShell>,
    );
    const group = screen.getByRole('group');
    const labelledby = group.getAttribute('aria-labelledby');
    expect(labelledby).toBeTruthy();
    expect(document.getElementById(labelledby as string)?.textContent).toContain(
      'Protótipo experimental, dados fictícios',
    );
  });

  it('Reiniciar chama onReset e anuncia "Protótipo reiniciado" (CA-09)', () => {
    const onReset = vi.fn();
    render(
      <PrototypeShell onReset={onReset}>
        <p>conteúdo</p>
      </PrototypeShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(onReset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('status').textContent).toBe('Protótipo reiniciado');
  });

  it('aceita um complemento na legenda (CA-06)', () => {
    render(
      <PrototypeShell onReset={() => {}} captionExtra="projeto em construção">
        <p>conteúdo</p>
      </PrototypeShell>,
    );
    expect(screen.getByText(/projeto em construção/)).toBeInTheDocument();
  });

  it('não faz nenhuma requisição de rede ao usar a moldura (CA-10)', () => {
    const { fetchMock } = installNetworkGuard();
    render(
      <PrototypeShell onReset={() => {}}>
        <p>conteúdo</p>
      </PrototypeShell>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Reiniciar' }));
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
