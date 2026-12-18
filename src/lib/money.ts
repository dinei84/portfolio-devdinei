/**
 * Dinheiro em centavos inteiros, sem ponto flutuante (T-04).
 * Regra do portfólio: nenhum cálculo de dinheiro usa `float`; tudo é centavo
 * inteiro e a formatação para R$ acontece só na hora de mostrar.
 */

const CENTAVOS_POR_REAL = 100;

/** Garante que um valor de dinheiro é um número inteiro de centavos. */
function exigirCentavosInteiros(centavos: number, api: string): void {
  if (!Number.isInteger(centavos)) {
    throw new Error(`${api}: espera centavos inteiros, recebeu ${centavos}.`);
  }
}

/**
 * Converte reais (decimal) em centavos inteiros.
 *
 * ATENÇÃO: use só para literais escritos direto no código com até 2 casas
 * decimais (ex.: `toCents(0.1)`), nunca para valores calculados ou com mais
 * casas. O float `1.005`, por exemplo, é `1.0049999...` em binário e viraria
 * 100 centavos. Dinheiro entra no sistema sempre como centavos inteiros.
 */
export function toCents(reais: number): number {
  return Math.round(reais * CENTAVOS_POR_REAL);
}

/** Soma centavos inteiros. Ex.: 10 + 20 = 30 centavos = R$ 0,30. */
export function sumCents(...centavos: number[]): number {
  for (const valor of centavos) exigirCentavosInteiros(valor, 'sumCents');
  return centavos.reduce((total, valor) => total + valor, 0);
}

/** Formata centavos inteiros em R$ brasileiro. Ex.: 30 -> "R$ 0,30". */
export function formatBRL(centavos: number): string {
  exigirCentavosInteiros(centavos, 'formatBRL');
  const sinal = centavos < 0 ? '-' : '';
  const absoluto = Math.abs(centavos);
  const reais = Math.floor(absoluto / CENTAVOS_POR_REAL);
  const resto = absoluto % CENTAVOS_POR_REAL;
  return `${sinal}R$ ${reais.toLocaleString('pt-BR')},${String(resto).padStart(2, '0')}`;
}
