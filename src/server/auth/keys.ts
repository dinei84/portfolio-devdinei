/** Chaves derivadas do AUTH_SECRET, uma por uso: vazar ou reaproveitar uma não abre as outras. */
import { createHmac, hkdfSync, randomInt, timingSafeEqual } from 'node:crypto';

export interface Chaves {
  jwt: Uint8Array;
  codigo: Uint8Array;
  csrf: Uint8Array;
  limite: Uint8Array;
}

export function derivarChaves(segredo: string): Chaves {
  if (segredo.length < 32) throw new Error('AUTH_SECRET precisa de pelo menos 32 caracteres.');
  const chave = (uso: string) =>
    new Uint8Array(hkdfSync('sha256', segredo, 'portfolio-devdinei', uso, 32));
  return {
    jwt: chave('jwt-v1'),
    codigo: chave('codigo-v1'),
    csrf: chave('csrf-v1'),
    limite: chave('limite-v1'),
  };
}

export const assinar = (chave: Uint8Array, texto: string): string =>
  createHmac('sha256', chave).update(texto).digest('base64url');

/** Compara em tempo constante. */
export function iguais(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Seis dígitos, de gerador criptográfico. */
export const novoCodigo = (): string => randomInt(0, 1_000_000).toString().padStart(6, '0');
