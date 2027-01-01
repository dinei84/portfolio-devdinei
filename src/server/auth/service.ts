/** Regras do login: senha, código por e-mail e sessão. Não conhece HTTP nem cookies. */
import { randomUUID } from 'node:crypto';
import { jwtVerify, SignJWT } from 'jose';
import type { Db } from '../db';
import { assinar, derivarChaves, iguais, novoCodigo } from './keys';
import { conferirSenha, SENHA_MAX } from './passwords';
import { contar, origemDoIp, zerar } from './rate-limit';

const MIN = 60_000;
export const CODIGO_VALE_MS = 10 * MIN;
export const CODIGO_TENTATIVAS = 5;
/** Sem uso por este tempo, a sessão acaba. */
export const SESSAO_PARADA_MS = 30 * MIN;
/** Mesmo em uso, a sessão acaba depois deste tempo. */
export const SESSAO_TOTAL_MS = 8 * 60 * MIN;
const RENOVAR_APOS_MS = 5 * MIN;

const EMISSOR = 'devdinei';
type Uso = 'codigo' | 'sessao';

export interface Admin {
  id: string;
  email: string;
}

type Limitado = { tipo: 'limite'; esperaSeg: number };
export type ResultadoSenha = { tipo: 'codigo'; bilhete: string } | { tipo: 'invalido' } | Limitado;
export type ResultadoCodigo =
  { tipo: 'sessao'; token: string } | { tipo: 'invalido' } | { tipo: 'expirado' } | Limitado;
export type ResultadoReenvio =
  { tipo: 'codigo'; bilhete: string } | { tipo: 'expirado' } | Limitado;

export interface Dependencias {
  db: Db;
  segredo: string;
  enviarCodigo: (email: string, codigo: string) => Promise<void>;
  agora?: () => Date;
}

export type Auth = ReturnType<typeof criarAuth>;

export function criarAuth({ db, segredo, enviarCodigo, agora = () => new Date() }: Dependencias) {
  const chaves = derivarChaves(segredo);

  const emitir = (uso: Uso, id: string, vence: Date) =>
    new SignJWT({})
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuer(EMISSOR)
      .setAudience(uso)
      .setJti(id)
      .setIssuedAt(agora())
      .setExpirationTime(vence)
      .sign(chaves.jwt);

  /** Confere assinatura, algoritmo, emissor, uso e validade. */
  async function ler(uso: Uso, token: string | undefined) {
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, chaves.jwt, {
        algorithms: ['HS256'],
        issuer: EMISSOR,
        audience: uso,
        requiredClaims: ['jti', 'exp', 'iat'],
        currentDate: agora(),
      });
      return { id: payload.jti ?? '', emitidoEm: (payload.iat ?? 0) * 1000 };
    } catch {
      return null;
    }
  }

  async function mandarCodigo(admin: Admin): Promise<{ bilhete: string } | Limitado> {
    const esperaSeg = await contar(db, chaves.limite, agora(), [
      { nome: 'email-hora', valor: admin.id, max: 8, janelaMs: 60 * MIN },
    ]);
    if (esperaSeg > 0) return { tipo: 'limite', esperaSeg };

    const id = randomUUID();
    const codigo = novoCodigo();
    const vence = new Date(agora().getTime() + CODIGO_VALE_MS);
    // Só o último código vale; apagar os anteriores também limpa os vencidos.
    await db.query('delete from login_challenges where admin_id = $1', [admin.id]);
    await db.query(
      'insert into login_challenges (id, admin_id, code_hash, expires_at) values ($1, $2, $3, $4)',
      [id, admin.id, assinar(chaves.codigo, `${id}:${codigo}`), vence],
    );
    await enviarCodigo(admin.email, codigo);
    return { bilhete: await emitir('codigo', id, vence) };
  }

  return {
    chaveCsrf: chaves.csrf,

    /** Etapa 1. A resposta é a mesma para e-mail inexistente e senha errada. */
    async entrar(emailDigitado: string, senha: string, ip: string): Promise<ResultadoSenha> {
      const email = emailDigitado.trim().toLowerCase();
      const origem = origemDoIp(ip);
      const esperaSeg = await contar(db, chaves.limite, agora(), [
        { nome: 'login-ip', valor: origem, max: 20, janelaMs: 15 * MIN },
        { nome: 'login-par', valor: `${origem}|${email}`, max: 5, janelaMs: 15 * MIN },
        // Contra tentativas espalhadas por muitos IPs.
        { nome: 'login-conta', valor: email, max: 50, janelaMs: 60 * MIN },
      ]);
      if (esperaSeg > 0) return { tipo: 'limite', esperaSeg };
      if (email.length > 254 || senha.length > SENHA_MAX) return { tipo: 'invalido' };

      const { rows } = await db.query<Admin & { password_hash: string }>(
        'select id, email, password_hash from admins where email = $1',
        [email],
      );
      const conta = rows[0];
      if (!(await conferirSenha(senha, conta?.password_hash ?? null)) || !conta) {
        return { tipo: 'invalido' };
      }
      await db.query('delete from rate_limits where reset_at < $1', [agora()]);
      const envio = await mandarCodigo(conta);
      return 'bilhete' in envio ? { tipo: 'codigo', ...envio } : envio;
    },

    /** O bilhete ainda serve para digitar o código? */
    bilheteValido: async (bilhete: string | undefined) => (await ler('codigo', bilhete)) !== null,

    async reenviar(bilhete: string | undefined): Promise<ResultadoReenvio> {
      const lido = await ler('codigo', bilhete);
      if (!lido) return { tipo: 'expirado' };
      const { rows } = await db.query<Admin>(
        `select a.id, a.email from login_challenges c join admins a on a.id = c.admin_id
         where c.id = $1 and c.consumed_at is null`,
        [lido.id],
      );
      const conta = rows[0];
      if (!conta) return { tipo: 'expirado' };
      const esperaSeg = await contar(db, chaves.limite, agora(), [
        { nome: 'reenvio', valor: conta.id, max: 1, janelaMs: MIN },
      ]);
      if (esperaSeg > 0) return { tipo: 'limite', esperaSeg };
      const envio = await mandarCodigo(conta);
      return 'bilhete' in envio ? { tipo: 'codigo', ...envio } : envio;
    },

    /** Etapa 2. */
    async confirmar(
      bilhete: string | undefined,
      digitado: string,
      ip: string,
    ): Promise<ResultadoCodigo> {
      const origem = origemDoIp(ip);
      const esperaSeg = await contar(db, chaves.limite, agora(), [
        { nome: 'codigo-ip', valor: origem, max: 20, janelaMs: 15 * MIN },
      ]);
      if (esperaSeg > 0) return { tipo: 'limite', esperaSeg };
      const lido = await ler('codigo', bilhete);
      if (!lido) return { tipo: 'expirado' };

      // Gasta a tentativa antes de comparar: palpites simultâneos não passam de cinco.
      const { rows } = await db.query<{ admin_id: string; code_hash: string; attempts: number }>(
        `update login_challenges set attempts = attempts + 1
         where id = $1 and consumed_at is null and expires_at > $2 and attempts < $3
         returning admin_id, code_hash, attempts`,
        [lido.id, agora(), CODIGO_TENTATIVAS],
      );
      const desafio = rows[0];
      if (!desafio) return { tipo: 'expirado' };
      const codigo = digitado.replace(/\s/g, '');
      if (!iguais(desafio.code_hash, assinar(chaves.codigo, `${lido.id}:${codigo}`))) {
        return { tipo: desafio.attempts >= CODIGO_TENTATIVAS ? 'expirado' : 'invalido' };
      }
      const usado = await db.query<{ email: string }>(
        `update login_challenges c set consumed_at = $2 from admins a
         where c.id = $1 and c.consumed_at is null and a.id = c.admin_id returning a.email`,
        [lido.id, agora()],
      );
      const conta = usado.rows[0];
      if (!conta) return { tipo: 'expirado' };

      const id = randomUUID();
      const inicio = agora();
      await db.query('delete from sessions where expires_at < $1', [inicio]);
      await db.query(
        'insert into sessions (id, admin_id, created_at, expires_at) values ($1, $2, $3, $4)',
        [id, desafio.admin_id, inicio, new Date(inicio.getTime() + SESSAO_TOTAL_MS)],
      );
      await zerar(db, chaves.limite, 'login-par', `${origem}|${conta.email}`);
      return {
        tipo: 'sessao',
        token: await emitir('sessao', id, new Date(inicio.getTime() + SESSAO_PARADA_MS)),
      };
    },

    /** Valida o JWT e a sessão no banco. `novoToken` vem quando é hora de renovar o cookie. */
    async sessao(token: string | undefined): Promise<{ admin: Admin; novoToken?: string } | null> {
      const lido = await ler('sessao', token);
      if (!lido) return null;
      const { rows } = await db.query<Admin & { expires_at: Date }>(
        `select a.id, a.email, s.expires_at from sessions s join admins a on a.id = s.admin_id
         where s.id = $1 and s.revoked_at is null and s.expires_at > $2`,
        [lido.id, agora()],
      );
      const linha = rows[0];
      if (!linha) return null;
      const admin = { id: linha.id, email: linha.email };
      const hoje = agora().getTime();
      if (hoje - lido.emitidoEm < RENOVAR_APOS_MS) return { admin };
      const vence = new Date(Math.min(hoje + SESSAO_PARADA_MS, linha.expires_at.getTime()));
      return { admin, novoToken: await emitir('sessao', lido.id, vence) };
    },

    /** Encerra no servidor: uma cópia do JWT deixa de valer na hora. */
    async sair(token: string | undefined): Promise<void> {
      const lido = await ler('sessao', token);
      if (lido)
        await db.query('update sessions set revoked_at = $2 where id = $1', [lido.id, agora()]);
    },
  };
}
