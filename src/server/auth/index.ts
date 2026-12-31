/** Liga as regras do login ao ambiente. Só é carregado em rota /admin, nunca no build. */
import {
  AUTH_SECRET,
  DATABASE_URL,
  MAIL_FROM,
  PROXY_HOPS,
  SITE_URL,
  SMTP_URL,
} from 'astro:env/server';
import { conectar } from './db';
import { correio } from './mail';
import { criarAuth } from './service';

const { protocol, hostname } = new URL(SITE_URL);
export const seguro = protocol === 'https:';
if (!seguro && hostname !== 'localhost') {
  throw new Error('SITE_URL precisa ser https fora do localhost.');
}

function carteiro() {
  if (SMTP_URL && MAIL_FROM) return correio(SMTP_URL, MAIL_FROM);
  if (!import.meta.env.DEV) throw new Error('Defina SMTP_URL e MAIL_FROM para enviar o código.');
  return async (para: string, codigo: string) => {
    console.log(`\n[login] sem SMTP configurado. Código para ${para}: ${codigo}\n`);
  };
}

export const auth = criarAuth({
  db: conectar(DATABASE_URL),
  segredo: AUTH_SECRET,
  enviarCodigo: carteiro(),
});
export { PROXY_HOPS, SITE_URL };
