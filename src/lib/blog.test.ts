import { afterEach, describe, expect, it, vi } from 'vitest';
import { dataDaBusca } from './blog';

afterEach(() => vi.unstubAllEnvs());

describe('dataDaBusca', () => {
  it.each(['UTC', 'America/Sao_Paulo', 'Asia/Tokyo'])('mostra o mesmo dia em %s', (fuso) => {
    vi.stubEnv('TZ', fuso);
    expect(dataDaBusca('April 30, 2025')).toBe('30 de abril de 2025');
    expect(dataDaBusca('2025-04-30')).toBe('30 de abril de 2025');
  });
  it('mantém o que não é data completa', () => {
    expect(dataDaBusca('2 days ago')).toBe('2 days ago');
  });
});
