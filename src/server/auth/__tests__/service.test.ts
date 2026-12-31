// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { SignJWT } from 'jose';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { derivarChaves } from '../keys';
import { gerarHash } from '../passwords';
import { type Auth, criarAuth, SESSAO_PARADA_MS, SESSAO_TOTAL_MS } from '../service';

const SEGREDO = 'segredo-de-teste-com-mais-de-32-caracteres';
const EMAIL = 'admin@example.com';
const SENHA = 'uma frase longa de teste';
/** Conta no limite, mas é recusada antes do hash: deixa rápido o teste com muitas tentativas. */
const LONGA = 'x'.repeat(200);
const IP = '203.0.113.7';
const MIN = 60_000;

let pg: PGlite;
let hash: string;
let auth: Auth;
let relogio: number;
let enviados: { email: string; codigo: string }[];

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(await readFile('db/migrations/001_auth.sql', 'utf8'));
  hash = await gerarHash(SENHA);
});

beforeEach(async () => {
  await pg.exec('truncate admins, rate_limits cascade');
  await pg.query('insert into admins (email, password_hash) values ($1, $2)', [EMAIL, hash]);
  relogio = Date.parse('2026-12-31T12:00:00Z');
  enviados = [];
  auth = criarAuth({
    db: pg,
    segredo: SEGREDO,
    agora: () => new Date(relogio),
    enviarCodigo: async (email, codigo) => void enviados.push({ email, codigo }),
  });
});

const ultimo = () => enviados.at(-1)?.codigo ?? '';
const errado = () => (ultimo() === '000000' ? '000001' : '000000');

async function bilhete(ip = IP) {
  const r = await auth.entrar(EMAIL, SENHA, ip);
  if (r.tipo !== 'codigo') throw new Error(`esperava código, veio ${r.tipo}`);
  return r.bilhete;
}
async function entrar() {
  const r = await auth.confirmar(await bilhete(), ultimo(), IP);
  if (r.tipo !== 'sessao') throw new Error(`esperava sessão, veio ${r.tipo}`);
  return r.token;
}

describe('senha', () => {
  it('hash argon2id com sal único: a mesma senha gera hashes diferentes', async () => {
    const outro = await gerarHash(SENHA);
    expect(hash).toMatch(/^\$argon2id\$v=19\$m=65536,t=3,p=1\$/);
    expect(outro).not.toBe(hash);
    expect(outro.split('$')[4]).not.toBe(hash.split('$')[4]);
  });

  it('senha errada e e-mail inexistente dão a mesma resposta, sem mandar e-mail', async () => {
    expect(await auth.entrar(EMAIL, 'errada', IP)).toEqual({ tipo: 'invalido' });
    expect(await auth.entrar('ninguem@example.com', SENHA, IP)).toEqual({ tipo: 'invalido' });
    expect(enviados).toEqual([]);
  });

  it('senha certa manda o código, mas ainda não abre sessão', async () => {
    const b = await bilhete();
    expect(enviados).toEqual([{ email: EMAIL, codigo: expect.stringMatching(/^\d{6}$/) }]);
    expect(await auth.sessao(b)).toBeNull();
  });
});

describe('limite de tentativas', () => {
  it('para na 6ª do mesmo IP para a mesma conta, até com a senha certa; volta depois', async () => {
    for (let i = 0; i < 5; i += 1) await auth.entrar(EMAIL, 'errada', IP);
    expect(await auth.entrar(EMAIL, SENHA, IP)).toEqual({ tipo: 'limite', esperaSeg: 900 });
    expect((await auth.entrar(EMAIL, SENHA, '198.51.100.1')).tipo).toBe('codigo');
    relogio += 15 * MIN;
    expect((await auth.entrar(EMAIL, SENHA, IP)).tipo).toBe('codigo');
  });

  it('tentativas ao mesmo tempo não furam o limite', async () => {
    const tipos = await Promise.all(
      Array.from({ length: 12 }, async () => (await auth.entrar(EMAIL, 'errada', IP)).tipo),
    );
    expect(tipos.filter((t) => t === 'invalido')).toHaveLength(5);
  });

  it('limita um IP que troca de conta e uma conta atacada de muitos IPs', async () => {
    const porIp = [];
    for (let i = 0; i < 21; i += 1)
      porIp.push((await auth.entrar(`a${i}@example.com`, LONGA, IP)).tipo);
    expect(porIp.at(-2)).toBe('invalido');
    expect(porIp.at(-1)).toBe('limite');
    const porConta = await Promise.all(
      Array.from(
        { length: 52 },
        async (_, i) => (await auth.entrar(EMAIL, LONGA, `10.0.0.${i}`)).tipo,
      ),
    );
    expect(porConta.filter((t) => t === 'limite')).toHaveLength(2);
  });

  it('o banco não guarda o IP nem o e-mail de quem tentou', async () => {
    await auth.entrar('curioso@example.com', 'x', IP);
    const { rows } = await pg.query('select key from rate_limits');
    expect(rows.length).toBeGreaterThan(0);
    expect(JSON.stringify(rows)).not.toMatch(/203\.0\.113|curioso/);
  });
});

describe('código por e-mail', () => {
  it('código certo abre a sessão e só funciona uma vez', async () => {
    const b = await bilhete();
    expect((await auth.confirmar(b, ultimo(), IP)).tipo).toBe('sessao');
    expect((await auth.confirmar(b, ultimo(), IP)).tipo).toBe('expirado');
  });

  it('dois envios simultâneos do código certo abrem uma sessão só', async () => {
    const b = await bilhete();
    const r = await Promise.all([1, 2].map(() => auth.confirmar(b, ultimo(), IP)));
    expect(r.filter(({ tipo }) => tipo === 'sessao')).toHaveLength(1);
  });

  it('depois de 5 erros, nem o código certo serve', async () => {
    const b = await bilhete();
    const tipos = [];
    for (let i = 0; i < 5; i += 1) tipos.push((await auth.confirmar(b, errado(), IP)).tipo);
    expect(tipos).toEqual(['invalido', 'invalido', 'invalido', 'invalido', 'expirado']);
    expect((await auth.confirmar(b, ultimo(), IP)).tipo).toBe('expirado');
  });

  it('vence em 10 minutos', async () => {
    const b = await bilhete();
    relogio += 10 * MIN + 1000;
    expect((await auth.confirmar(b, ultimo(), IP)).tipo).toBe('expirado');
  });

  it('reenvio troca o código, mata o anterior e tem espera de 1 minuto', async () => {
    const antigo = await bilhete();
    const codigoAntigo = ultimo();
    const novo = await auth.reenviar(antigo);
    if (novo.tipo !== 'codigo') throw new Error(novo.tipo);
    expect((await auth.confirmar(antigo, codigoAntigo, IP)).tipo).toBe('expirado');
    expect((await auth.reenviar(novo.bilhete)).tipo).toBe('limite');
    expect((await auth.confirmar(novo.bilhete, ultimo(), IP)).tipo).toBe('sessao');
  });

  it('no máximo 8 e-mails por hora, vindo de onde vier', async () => {
    const tipos = [];
    for (let i = 0; i < 9; i += 1)
      tipos.push((await auth.entrar(EMAIL, SENHA, `10.1.0.${i}`)).tipo);
    expect(tipos.filter((t) => t === 'codigo')).toHaveLength(8);
    expect(tipos.at(-1)).toBe('limite');
  });

  it('o banco guarda só o HMAC do código', async () => {
    await bilhete();
    const { rows } = await pg.query('select * from login_challenges');
    expect(JSON.stringify(rows)).not.toContain(`"${ultimo()}"`);
  });
});

describe('sessão (JWT)', () => {
  it('sair encerra no servidor: a cópia do token para de valer', async () => {
    const token = await entrar();
    expect((await auth.sessao(token))?.admin.email).toBe(EMAIL);
    await auth.sair(token);
    expect(await auth.sessao(token)).toBeNull();
  });

  it('acaba após 30 minutos parada', async () => {
    const token = await entrar();
    relogio += SESSAO_PARADA_MS + 1000;
    expect(await auth.sessao(token)).toBeNull();
  });

  it('renova com o uso, mas acaba em 8 horas', async () => {
    let token = await entrar();
    const inicio = relogio;
    while (relogio - inicio < SESSAO_TOTAL_MS - 20 * MIN) {
      relogio += 20 * MIN;
      const s = await auth.sessao(token);
      if (!s) break;
      token = s.novoToken ?? token;
    }
    expect(relogio - inicio).toBe(SESSAO_TOTAL_MS - 20 * MIN);
    relogio += 21 * MIN;
    expect(await auth.sessao(token)).toBeNull();
  });

  it('recusa token adulterado, sem assinatura, de outra chave ou de outro uso', async () => {
    const token = await entrar();
    const [cabecalho, corpo = '', assinatura] = token.split('.');
    const dados = JSON.parse(Buffer.from(corpo, 'base64url').toString());
    const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const forjar = (chave: Uint8Array, uso: string) =>
      new SignJWT({ ...dados, aud: uso }).setProtectedHeader({ alg: 'HS256' }).sign(chave);
    const falsos = [
      `${cabecalho}.${b64({ ...dados, exp: dados.exp + 99999 })}.${assinatura}`,
      `${b64({ alg: 'none' })}.${corpo}.`,
      await forjar(derivarChaves(`outro-${SEGREDO}`).jwt, 'sessao'),
      await forjar(derivarChaves(SEGREDO).jwt, 'codigo'),
      'lixo',
      '',
    ];
    for (const falso of falsos) expect(await auth.sessao(falso)).toBeNull();
    // Prova de que a forja acima falha pelo motivo certo.
    expect(await auth.sessao(await forjar(derivarChaves(SEGREDO).jwt, 'sessao'))).not.toBeNull();
  });
});
