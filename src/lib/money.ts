/**
 * Dinheiro em centavos inteiros, sem ponto flutuante (T-04).
 * Regra do portfólio: nenhum cálculo de dinheiro usa `float`; tudo é centavo
 * inteiro e a formatação para R$ acontece só na hora de mostrar.
 */

const CENTAVOS_POR_REAL = 100;

/** Converte reais (decimal) em centavos inteiros, arredondando. */
export function toCents(reais: number): number {
  return Math.round(reais * CENTAVOS_POR_REAL);
}

/** Soma centavos inteiros. Ex.: 10 + 20 = 30 centavos = R$ 0,30. */
export function sumCents(...centavos: number[]): number {
  return centavos.reduce((total, valor) => total + valor, 0);
}

/** Formata centavos inteiros em R$ brasileiro. Ex.: 30 -> "R$ 0,30". */
export function formatBRL(centavos: number): string {
  const sinal = centavos < 0 ? '-' : '';
  const absoluto = Math.abs(centavos);
  const reais = Math.floor(absoluto / CENTAVOS_POR_REAL);
  const resto = absoluto % CENTAVOS_POR_REAL;
  return `${sinal}R$ ${reais.toLocaleString('pt-BR')},${String(resto).padStart(2, '0')}`;
}
