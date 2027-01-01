// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { csrfValido, mesmaOrigem, novaSementeCsrf, tokenCsrf } from '../csrf';
import { derivarChaves } from '../keys';
import { problemaDaSenha } from '../passwords';
import { ipDoVisitante, origemDoIp } from '../rate-limit';

const { csrf: chave } = derivarChaves('segredo-de-teste-com-mais-de-32-caracteres');

describe('CSRF', () => {
  it('só aceita o token da própria semente', () => {
    const [a, b] = [novaSementeCsrf(), novaSementeCsrf()];
    expect(csrfValido(chave, a, tokenCsrf(chave, a))).toBe(true);
    expect(csrfValido(chave, a, tokenCsrf(chave, b))).toBe(false);
    expect(csrfValido(chave, a, a)).toBe(false);
    expect(csrfValido(chave, undefined, tokenCsrf(chave, ''))).toBe(false);
    expect(csrfValido(chave, a, null)).toBe(false);
  });

  it('exige a mesma origem', () => {
    const h = (init: Record<string, string>) => mesmaOrigem(new Headers(init), 'https://d.dev');
    expect(h({ origin: 'https://d.dev' })).toBe(true);
    expect(h({ origin: 'https://d.dev', 'sec-fetch-site': 'same-origin' })).toBe(true);
    expect(h({ origin: 'https://d.dev', 'sec-fetch-site': 'same-site' })).toBe(false);
    expect(h({ origin: 'https://d.dev.mau.com' })).toBe(false);
    expect(h({ origin: 'null' })).toBe(false);
    expect(h({})).toBe(false);
  });
});

describe('IP do visitante', () => {
  it('ignora X-Forwarded-For sem proxy e, com proxy, a parte que o visitante forja', () => {
    expect(ipDoVisitante('10.0.0.1', '1.1.1.1', 0)).toBe('10.0.0.1');
    expect(ipDoVisitante('10.0.0.1', '1.1.1.1, 203.0.113.7', 1)).toBe('203.0.113.7');
    expect(ipDoVisitante('10.0.0.1', '1.1.1.1', 3)).toBe('10.0.0.1');
  });

  it('agrupa IPv6 por /64 e trata IPv4 mapeado como IPv4', () => {
    expect(origemDoIp('2001:db8:1:2:aaaa::1')).toBe('2001:db8:1:2');
    expect(origemDoIp('2001:0db8:1:2:bbbb:1:2:3')).toBe('2001:db8:1:2');
    expect(origemDoIp('2001:db8::1')).toBe('2001:db8:0:0');
    expect(origemDoIp('::ffff:203.0.113.7')).toBe('203.0.113.7');
  });
});

it('segredo curto não sobe e senha fraca não passa', () => {
  expect(() => derivarChaves('curto')).toThrow('32');
  expect(problemaDaSenha('curta', 'dinei@example.com')).toMatch(/12/);
  expect(problemaDaSenha('aaaaaaaaaaaaaaa', 'dinei@example.com')).toMatch(/repete/);
  expect(problemaDaSenha('dinei-portfolio-9', 'dinei@example.com')).toMatch(/e-mail/);
  expect(problemaDaSenha('uma frase longa de teste', 'dinei@example.com')).toBeNull();
});
