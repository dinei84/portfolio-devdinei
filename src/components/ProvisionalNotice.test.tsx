import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProvisionalNotice } from './ProvisionalNotice';

describe('ProvisionalNotice', () => {
  it('mostra o título como cabeçalho e o aviso provisório', () => {
    render(<ProvisionalNotice title="Protótipo: DiPDV" />);

    expect(screen.getByRole('heading', { level: 1, name: 'Protótipo: DiPDV' })).toBeInTheDocument();
    expect(screen.getByText(/Página provisória/)).toBeInTheDocument();
  });
});
