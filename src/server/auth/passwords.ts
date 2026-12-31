/** Senhas: argon2id, com sal aleatório de 16 bytes por senha, gerado pela biblioteca. */
import { hash, verify } from '@node-rs/argon2';

// 64 MiB e 3 passadas: acima do mínimo da OWASP (19 MiB e 2). O algoritmo padrão é o argon2id.
const CUSTO = { memoryCost: 64 * 1024, timeCost: 3, parallelism: 1 };

export const SENHA_MIN = 12;
/** Teto: sem ele, uma senha de megabytes viraria um jeito de travar o servidor. */
export const SENHA_MAX = 128;

export function problemaDaSenha(senha: string, email: string): string | null {
  if (senha.length < SENHA_MIN) return `Use pelo menos ${SENHA_MIN} caracteres.`;
  if (senha.length > SENHA_MAX) return `Use no máximo ${SENHA_MAX} caracteres.`;
  if (new Set(senha).size < 5) return 'A senha repete caracteres demais.';
  const usuario = email.split('@')[0] ?? '';
  if (usuario.length > 2 && senha.toLowerCase().includes(usuario.toLowerCase()))
    return 'A senha não pode conter o seu e-mail.';
  return null;
}

export const gerarHash = (senha: string): Promise<string> => hash(senha, CUSTO);

let hashFalso: Promise<string> | undefined;

/**
 * Confere a senha. Sem conta (`null`), faz a mesma conta contra um hash qualquer: o tempo de
 * resposta não revela se o e-mail existe.
 */
export async function conferirSenha(senha: string, guardado: string | null): Promise<boolean> {
  hashFalso ??= gerarHash(crypto.randomUUID());
  const confere = await verify(guardado ?? (await hashFalso), senha);
  return guardado !== null && confere;
}
