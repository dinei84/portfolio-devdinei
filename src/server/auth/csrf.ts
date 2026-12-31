/**
 * CSRF, em três camadas: cookies SameSite=Strict, origem da requisição e token no formulário.
 * O token é o HMAC de um valor aleatório que só este site grava em cookie HttpOnly.
 */
import { randomBytes } from 'node:crypto';
import { assinar, iguais } from './keys';

export const CAMPO_CSRF = 'csrf';
export const novaSementeCsrf = (): string => randomBytes(32).toString('base64url');
export const tokenCsrf = (chave: Uint8Array, semente: string): string => assinar(chave, semente);

export function csrfValido(
  chave: Uint8Array,
  semente: string | undefined,
  token: FormDataEntryValue | null,
): boolean {
  return (
    Boolean(semente) && typeof token === 'string' && iguais(tokenCsrf(chave, semente ?? ''), token)
  );
}

/** Todo navegador atual manda Origin em POST. Sem ele, ou com outro site, a requisição é barrada. */
export function mesmaOrigem(headers: Headers, siteUrl: string): boolean {
  const site = headers.get('sec-fetch-site');
  if (site !== null && site !== 'same-origin') return false;
  return headers.get('origin') === new URL(siteUrl).origin;
}
