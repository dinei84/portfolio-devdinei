import { describe, expect, it } from 'vitest';
import { formatBRL, sumCents, toCents } from './money';

describe('money (centavos inteiros)', () => {
  it('soma 0,10 + 0,20 e dá exatamente R$ 0,30 (sem erro de float)', () => {
    const total = sumCents(toCents(0.1), toCents(0.2));
    expect(total).toBe(30);
    expect(formatBRL(total)).toBe('R$ 0,30');
  });

  it('converte reais em centavos inteiros, arredondando', () => {
    expect(toCents(0.1)).toBe(10);
    expect(toCents(0.2)).toBe(20);
    expect(toCents(1.5)).toBe(150);
    expect(toCents(19.99)).toBe(1999);
  });

  it('formata centavos em R$ brasileiro', () => {
    expect(formatBRL(0)).toBe('R$ 0,00');
    expect(formatBRL(5)).toBe('R$ 0,05');
    expect(formatBRL(150)).toBe('R$ 1,50');
    expect(formatBRL(123456)).toBe('R$ 1.234,56');
    expect(formatBRL(-150)).toBe('-R$ 1,50');
  });

  it('soma centavos sem acumular erro de ponto flutuante', () => {
    expect(sumCents(10, 20, 30)).toBe(60);
    expect(sumCents(999, 1)).toBe(1000);
  });
});
