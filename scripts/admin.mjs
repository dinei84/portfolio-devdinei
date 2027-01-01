// Tarefas do login, no terminal:
//   npm run auth:preparar  cria o .env com segredos aleatórios (não mexe se já existir)
//   npm run db:migrar      aplica db/migrations/*.sql que ainda faltam
//   npm run admin:senha    cria o admin ou troca a senha dele, e encerra as sessões abertas
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { chmod, readdir, readFile, writeFile } from 'node:fs/promises';
import { createInterface } from 'node:readline/promises';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const caminho = (relativo) => fileURLToPath(new URL(`../${relativo}`, import.meta.url));
const ENV = caminho('.env');

async function preparar() {
  if (existsSync(ENV)) return console.log('.env já existe: nada foi alterado.');
  const senhaBanco = randomBytes(24).toString('hex');
  const valores = {
    AUTH_SECRET: randomBytes(48).toString('base64url'),
    POSTGRES_PASSWORD: senhaBanco,
    DATABASE_URL: `postgres://portfolio:${senhaBanco}@localhost:5434/portfolio`,
  };
  let texto = await readFile(caminho('.env.example'), 'utf8');
  for (const [nome, valor] of Object.entries(valores)) {
    texto = texto.replace(new RegExp(`^${nome}=$`, 'm'), `${nome}=${valor}`);
  }
  await writeFile(ENV, texto, { mode: 0o600, flag: 'wx' });
  await chmod(ENV, 0o600);
  console.log('.env criado com segredos aleatórios, legível só por você.');
}

async function comBanco(tarefa) {
  if (!process.env.DATABASE_URL && existsSync(ENV)) process.loadEnvFile(ENV);
  if (!process.env.DATABASE_URL) throw new Error('Sem DATABASE_URL: rode npm run auth:preparar.');
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await tarefa(db);
  } finally {
    await db.end();
  }
}

async function transacao(db, tarefa) {
  await db.query('begin');
  try {
    await tarefa();
    await db.query('commit');
  } catch (error) {
    await db.query('rollback');
    throw error;
  }
}

async function migrar(db) {
  await db.query('create table if not exists migrations (name text primary key)');
  const { rows } = await db.query('select name from migrations');
  const feitas = new Set(rows.map(({ name }) => name));
  const pasta = caminho('db/migrations/');
  const novas = (await readdir(pasta)).filter((n) => n.endsWith('.sql') && !feitas.has(n)).sort();
  for (const nome of novas) {
    await transacao(db, async () => {
      await db.query(await readFile(pasta + nome, 'utf8'));
      await db.query('insert into migrations (name) values ($1)', [nome]);
    });
    console.log(`aplicada: ${nome}`);
  }
  if (novas.length === 0) console.log('banco já está em dia.');
}

/** Pergunta no terminal; com `oculto`, o que é digitado não aparece. */
async function perguntar(texto, oculto = false) {
  const saida = new Writable({
    write(pedaco, _enc, fim) {
      if (!oculto) process.stdout.write(pedaco);
      fim();
    },
  });
  if (oculto) process.stdout.write(texto);
  const leitor = createInterface({ input: process.stdin, output: saida, terminal: true });
  const resposta = await leitor.question(oculto ? '' : texto);
  leitor.close();
  if (oculto) process.stdout.write('\n');
  return resposta;
}

async function senha(db) {
  if (!process.stdin.isTTY) throw new Error('Rode num terminal: a senha é digitada na hora.');
  const { gerarHash, problemaDaSenha } = await import('../src/server/auth/passwords.ts');
  const email = (await perguntar('E-mail do admin: ')).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('E-mail inválido.');
  const nova = await perguntar('Senha (12 caracteres ou mais): ', true);
  const problema = problemaDaSenha(nova, email);
  if (problema) throw new Error(problema);
  if ((await perguntar('Repita a senha: ', true)) !== nova) throw new Error('As senhas diferem.');
  const hash = await gerarHash(nova);
  await transacao(db, async () => {
    const { rows } = await db.query(
      `insert into admins (email, password_hash) values ($1, $2)
       on conflict (email) do update set password_hash = excluded.password_hash, updated_at = now()
       returning id`,
      [email, hash],
    );
    await db.query('delete from sessions where admin_id = $1', [rows[0].id]);
    await db.query('delete from login_challenges where admin_id = $1', [rows[0].id]);
  });
  console.log(`Pronto: ${email} já pode entrar em /admin/login/.`);
}

const tarefas = {
  preparar,
  migrar: () => comBanco(migrar),
  senha: () => comBanco(senha),
};

try {
  const tarefa = tarefas[process.argv[2]];
  if (!tarefa) throw new Error(`Use: ${Object.keys(tarefas).join(', ')}.`);
  await tarefa();
} catch (error) {
  console.error(error.message || error.code);
  process.exitCode = 1;
}
