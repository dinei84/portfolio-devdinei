import { describe, expect, it } from 'vitest';
import { formatBRL, sumCents, toCents } from './money';

describe('money (centavos inteiros)', () => {
  it('soma 0,10 + 0,20 e dá exatamente R$ 0,30 (sem erro de float)', () => {
    const total = sumCents(toCents(0.1), toCents(0.2));
    expect(total).toBe(30);
    expect(formatBRL(total)).toBe('R$ 0,30');
  });

  it('converte literais decimais simples em centavos inteiros', () => {
    expect(toCents(0.1)).toBe(10);
    expect(toCents(0.2)).toBe(20);
    expect(toCents(1.5)).toBe(150);
    expect(toCents(19.99)).toBe(1999);
  });

  it('toCents é só para literais decimais simples (documentado no JSDoc)', () => {
    // 0.10 e 0.20 têm representação estável em float. Valores como 1.005 não
    // têm (1.005 é 1.0049999... em binário), então não os usamos aqui: o
    // dinheiro entra sempre como centavos inteiros. Este teste só fixa o
    // comportamento para os literais curtos que o código realmente usa.
    expect(Number.isInteger(toCents(0.1))).toBe(true);
    expect(Number.isInteger(toCents(0.2))).toBe(true);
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

  it('rejeita centavos não inteiros', () => {
    expect(() => formatBRL(30.5)).toThrow(/centavos inteiros/);
    expect(() => sumCents(10, 20.5)).toThrow(/centavos inteiros/);
    expect(() => formatBRL(NaN)).toThrow(/centavos inteiros/);
  });
});
