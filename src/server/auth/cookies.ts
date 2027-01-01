/**
 * Cookies do login: HttpOnly (JavaScript não lê), SameSite=Strict (outro site não envia) e, em
 * https, Secure com prefixo __Host- (nenhum subdomínio consegue gravar por cima).
 */
import type { AstroCookies } from 'astro';

export type NomeCookie = 'sessao' | 'codigo' | 'csrf';

export function cofre(cookies: AstroCookies, seguro: boolean) {
  const nome = (cookie: NomeCookie) => `${seguro ? '__Host-' : ''}admin-${cookie}`;
  const opcoes = { path: '/', httpOnly: true, sameSite: 'strict', secure: seguro } as const;
  return {
    ler: (cookie: NomeCookie) => cookies.get(nome(cookie))?.value,
    // Sem maxAge: some ao fechar o navegador. A validade real está no JWT e no banco.
    gravar: (cookie: NomeCookie, valor: string) => cookies.set(nome(cookie), valor, opcoes),
    apagar: (cookie: NomeCookie) => cookies.delete(nome(cookie), opcoes),
  };
}
