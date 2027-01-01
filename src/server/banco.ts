import { DATABASE_URL } from 'astro:env/server';
import { conectar } from './db';

/** Uma conexão compartilhada pelo login e pelo blog. */
export const banco = conectar(DATABASE_URL);
