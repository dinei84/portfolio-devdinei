// Confere o login no servidor de produção (dist/), num banco temporário que é apagado no fim:
// - /admin fechado sem sessão, com cabeçalhos de segurança;
// - CSRF: POST sem origem, de outro site ou sem token é recusado;
// - limite de tentativas, inclusive com X-Forwarded-For forjado;
// - fluxo completo no Chrome, com o código lido do e-mail recebido;
// - blog: escrever, publicar, ler e tentar injetar código (verify-blog.mjs);
// - ideias: busca com uma API falsa, sugestões forjadas e rascunho com fonte (verify-ideias.mjs);
// - cookies fora do alcance do JavaScript; sair invalida cópias do token; WCAG A/AA.
// Uso: npm run build && npm run verify:auth   (precisa de DATABASE_URL com permissão de criar banco)
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createServer } from 'node:net';
import { join } from 'node:path';
import pg from 'pg';
import { gerarHash } from '../src/server/auth/passwords.ts';
import { launchChrome, ROOT } from './site.mjs';
import { verificarBlog } from './verify-blog.mjs';
import { apiFalsa, verificarIdeias } from './verify-ideias.mjs';

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const EMAIL = 'admin@example.com';
const SENHA = randomBytes(18).toString('base64url');

if (!process.env.DATABASE_URL && existsSync(join(ROOT, '.env')))
  process.loadEnvFile(join(ROOT, '.env'));
if (!process.env.DATABASE_URL) throw new Error('Defina DATABASE_URL.');

const problemas = [];
let feitas = 0;
function conferir(nome, ok, detalhe = '') {
  feitas += 1;
  if (!ok) problemas.push(`${nome}${detalhe ? `: ${detalhe}` : ''}`);
}

/** Recebe e-mails e guarda o texto. Só o que o nodemailer precisa do SMTP. */
const emails = [];
const smtp = createServer((socket) => {
  let corpo = null;
  let resto = '';
  socket.on('error', () => {});
  socket.write('220 teste\r\n');
  socket.on('data', (dados) => {
    resto += dados;
    const linhas = resto.split('\r\n');
    resto = linhas.pop();
    for (const linha of linhas) {
      if (corpo !== null) {
        if (linha === '.') {
          emails.push(corpo);
          corpo = null;
          socket.write('250 ok\r\n');
        } else corpo += `${linha}\n`;
      } else if (/^DATA/i.test(linha)) {
        corpo = '';
        socket.write('354 pode mandar\r\n');
      } else if (/^QUIT/i.test(linha)) socket.end('221 tchau\r\n');
      else socket.write('250 ok\r\n');
    }
  });
});
await new Promise((ok) => smtp.listen(0, '127.0.0.1', ok));
const codigoDoEmail = () => /código é (\d{6})/.exec(decodificar(emails.at(-1) ?? ''))?.[1] ?? '';
function decodificar(email) {
  const [cabecalho, ...partes] = email.split('\n\n');
  const texto = partes.join('\n\n');
  if (/base64/i.test(cabecalho)) return Buffer.from(texto, 'base64').toString();
  const bytes = texto
    .replace(/=\n/g, '')
    .replace(/=([0-9A-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  return Buffer.from(bytes, 'latin1').toString();
}

const urlAdmin = new URL(process.env.DATABASE_URL);
const banco = `portfolio_teste_${randomBytes(6).toString('hex')}`;
const urlTeste = new URL(urlAdmin);
urlTeste.pathname = `/${banco}`;

const portaLivre = () =>
  new Promise((ok) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => ok(port));
    });
  });

const api = await apiFalsa();
const servidores = [];
async function subir(env = {}) {
  const porta = await portaLivre();
  const origem = `http://localhost:${porta}`;
  const processo = spawn(process.execPath, [join(ROOT, 'dist/server/entry.mjs')], {
    env: {
      PATH: process.env.PATH,
      HOST: 'localhost',
      PORT: String(porta),
      SITE_URL: origem,
      AUTH_SECRET: randomBytes(32).toString('hex'),
      DATABASE_URL: urlTeste.href,
      SMTP_URL: `smtp://127.0.0.1:${smtp.address().port}`,
      MAIL_FROM: 'site@example.com',
      ANTHROPIC_API_KEY: 'chave-de-teste',
      ANTHROPIC_BASE_URL: api.url,
      ...env,
    },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  servidores.push(processo);
  for (let i = 0; i < 100; i += 1) {
    if (await fetch(origem).catch(() => null)) return origem;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  throw new Error('o servidor não subiu');
}

const pedir = (url, init) => fetch(url, { redirect: 'manual', ...init });
/** Abre o login como um navegador: devolve o cookie e o token do formulário. */
async function formulario(origem) {
  const r = await pedir(`${origem}/admin/login/`);
  const cookie = r.headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ');
  const csrf = /name="csrf" value="([^"]+)"/.exec(await r.text())?.[1] ?? '';
  return { cookie, csrf, cabecalhos: r.headers };
}
const postar = (origem, { cookie = '', headers = {}, ...campos }) =>
  pedir(`${origem}/admin/login/`, {
    method: 'POST',
    headers: { cookie, origin: origem, ...headers },
    body: new URLSearchParams(campos),
  });

async function semSessao(origem) {
  for (const rota of ['/admin/', '/admin', '/%61dmin/', '//admin/', '/admin/./', '/admin/index']) {
    const r = await pedir(origem + rota);
    const texto = await r.text();
    conferir(`${rota} sem sessão`, !/<h1[^>]*>\s*Textos/.test(texto), `respondeu ${r.status}`);
  }
  const r = await pedir(`${origem}/admin/`);
  conferir(
    'painel manda para o login',
    r.status === 303 && r.headers.get('location') === '/admin/login/',
  );
  const verificar = await pedir(`${origem}/admin/verificar/`);
  conferir('segunda etapa exige a primeira', verificar.status === 303);

  const { cabecalhos } = await formulario(origem);
  conferir('sem cache', cabecalhos.get('cache-control') === 'no-store');
  conferir('fora de iframe', cabecalhos.get('x-frame-options') === 'DENY');
  conferir(
    'política de conteúdo',
    /default-src 'none'/.test(cabecalhos.get('content-security-policy') ?? ''),
  );
  const home = await pedir(origem);
  conferir(
    'site público sem cookie',
    home.status === 200 && home.headers.getSetCookie().length === 0,
  );
}

async function csrf(origem) {
  const { cookie, csrf: token } = await formulario(origem);
  const outro = await formulario(origem);
  const base = { email: 'x@example.com', senha: 'y' };
  const casos = {
    'sem token': { cookie, ...base },
    'token de outro visitante': { cookie, csrf: outro.csrf, ...base },
    'sem cookie': { csrf: token, ...base },
    'origem de outro site': {
      cookie,
      csrf: token,
      ...base,
      headers: { origin: 'https://mau.example' },
    },
    'origem nula': { cookie, csrf: token, ...base, headers: { origin: 'null' } },
    'sec-fetch-site de fora': {
      cookie,
      csrf: token,
      ...base,
      headers: { 'sec-fetch-site': 'cross-site' },
    },
  };
  for (const [nome, caso] of Object.entries(casos)) {
    const { status } = await postar(origem, caso);
    conferir(`CSRF ${nome}`, status === 403, `respondeu ${status}`);
  }
  const valido = await postar(origem, { cookie, csrf: token, ...base });
  conferir(
    'formulário legítimo chega ao login',
    valido.status === 401,
    `respondeu ${valido.status}`,
  );
}

async function limite(origem) {
  const { cookie, csrf: token } = await formulario(origem);
  const status = [];
  for (let i = 0; i < 6; i += 1) {
    const headers = { 'x-forwarded-for': `198.51.100.${i}` };
    const r = await postar(origem, {
      cookie,
      csrf: token,
      email: 'z@example.com',
      senha: 'y',
      headers,
    });
    status.push(r.status);
  }
  conferir(
    'limite não cai com IP forjado',
    status.join() === '401,401,401,401,401,429',
    status.join(),
  );
}

async function emHttps() {
  const site = 'https://site.example';
  const origem = await subir({ SITE_URL: site });
  const r = await pedir(`${origem}/admin/login/`);
  const [cookie = ''] = r.headers.getSetCookie();
  const completo = ['__Host-admin-csrf=', 'Path=/', 'HttpOnly', 'Secure', 'SameSite=Strict'];
  conferir(
    'cookie em https',
    completo.every((parte) => cookie.includes(parte)),
    cookie.split(';').slice(1).join(';'),
  );
  conferir('HSTS em https', r.headers.has('strict-transport-security'));
}

async function navegador(origem) {
  const chrome = await launchChrome();
  const context = await chrome.newContext({
    viewport: { width: 1280, height: 900 },
    reducedMotion: 'reduce',
  });
  try {
    context.setDefaultTimeout(8000);
    const page = await context.newPage();
    page.on('pageerror', (e) => problemas.push(`erro de JS: ${e.message}`));
    page.on('console', (m) => {
      // O Chrome registra as respostas 401 esperadas dos testes de erro.
      if (m.type() === 'error' && !/status of 401|ERR_FAILED/.test(m.text()))
        problemas.push(`console: ${m.text()}`);
    });
    const acessivel = async (nome) => {
      // A política da página barra scripts de fora: o axe entra pelo protocolo de depuração.
      await page.evaluate(await readFile(AXE, 'utf8'));
      for (const escuro of [false, true]) {
        await page.evaluate((e) => document.documentElement.classList.toggle('dark', e), escuro);
        const { violations } = await page.evaluate(() =>
          globalThis.axe.run(document, {
            runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          }),
        );
        conferir(
          `WCAG ${nome}`,
          violations.length === 0,
          violations.map((v) => `${v.id} ${v.nodes[0]?.html}`).join(),
        );
      }
      await page.setViewportSize({ width: 360, height: 800 });
      const sobra = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      conferir(`largura ${nome}`, sobra <= 0, `${sobra}px`);
      if (process.env.FOTOS)
        await page.screenshot({ path: join(process.env.FOTOS, `${nome}-360.png`) });
      await page.setViewportSize({ width: 1280, height: 900 });
      if (process.env.FOTOS)
        await page.screenshot({ path: join(process.env.FOTOS, `${nome}.png`) });
    };

    await page.goto(origem);
    await acessivel('principal');
    await page.getByRole('link', { name: 'Entrar na conta' }).click();
    await page.waitForURL('**/admin/login/');
    await acessivel('login');
    await page.getByLabel('E-mail').fill(EMAIL);
    await page.getByLabel('Senha').fill('senha errada mesmo');
    await page.getByRole('button', { name: 'Continuar' }).click();
    conferir('senha errada avisa', await page.getByRole('alert').isVisible());
    await page.getByLabel('E-mail').fill(EMAIL);
    await page.getByLabel('Senha').fill(SENHA);
    await page.getByRole('button', { name: 'Continuar' }).click();
    await page.waitForURL('**/admin/verificar/');
    await acessivel('codigo');
    conferir('chegou um e-mail', emails.length === 1, String(emails.length));

    const codigo = codigoDoEmail();
    await page.goto(`${origem}/admin/`);
    conferir('só a senha não abre o painel', page.url().includes('/admin/login'));
    await page.goto(`${origem}/admin/verificar/`);
    await page.getByLabel('Código').fill(codigo === '111111' ? '222222' : '111111');
    await page.getByRole('button', { name: 'Entrar' }).click();
    conferir('código errado avisa', await page.getByRole('alert').isVisible());
    await page.getByRole('button', { name: 'Enviar outro código' }).click();
    await page.getByText('Enviamos um código novo').waitFor();
    conferir('reenvio manda outro e-mail', emails.length === 2, String(emails.length));
    await page.getByLabel('Código').fill(codigoDoEmail());
    await page.getByRole('button', { name: 'Entrar' }).click();
    await page.waitForURL(`${origem}/admin/`);
    conferir(
      'painel abre',
      await page.getByRole('heading', { name: 'Textos', exact: true }).isVisible(),
    );

    await page.getByRole('link', { name: 'Ver site' }).click();
    await page.waitForURL(`${origem}/`);
    await page.getByRole('link', { name: 'Entrar na conta' }).click();
    await page.waitForURL(`${origem}/admin/`);
    conferir('ícone abre o painel de quem já entrou', page.url() === `${origem}/admin/`);

    await verificarBlog({ page, context, origem, conferir, acessivel, pedir });
    await verificarIdeias({ page, context, origem, conferir, acessivel, pedir, api });
    await page.goto(`${origem}/admin/`);

    const visivel = await page.evaluate(
      () => document.cookie + JSON.stringify({ ...localStorage }),
    );
    conferir('JavaScript não vê o token', !/admin|eyJ/.test(visivel), visivel);
    const cookies = await context.cookies();
    conferir(
      'cookies HttpOnly e Strict',
      cookies.every((c) => c.httpOnly && c.sameSite === 'Strict'),
    );
    const copia = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
    const abre = async () =>
      (await pedir(`${origem}/admin/`, { headers: { cookie: copia } })).status;
    conferir('a cópia vale antes de sair', (await abre()) === 200);
    await page.getByRole('button', { name: 'Sair' }).click();
    await page.getByText('Você saiu do painel').waitFor();
    conferir('a cópia deixa de valer ao sair', (await abre()) === 303);
    await page.goBack();
    conferir(
      'voltar não mostra o painel',
      !(await page.getByRole('heading', { name: 'Textos', exact: true }).isVisible()),
    );
  } catch (error) {
    const tela = await context.pages()[0]?.locator('body').innerText();
    throw new Error(`${error.message}\nTela: ${tela}`, { cause: error });
  } finally {
    await chrome.close();
  }
}

const mestre = new pg.Client({ connectionString: urlAdmin.href });
await mestre.connect();
await mestre.query(`create database ${banco}`);
try {
  const db = new pg.Client({ connectionString: urlTeste.href });
  await db.connect();
  const migracoes = join(ROOT, 'db/migrations');
  for (const nome of (await readdir(migracoes)).sort())
    await db.query(await readFile(join(migracoes, nome), 'utf8'));
  await db.query('insert into admins (email, password_hash) values ($1, $2)', [
    EMAIL,
    await gerarHash(SENHA),
  ]);
  await db.end();
  const origem = await subir();
  await semSessao(origem);
  await csrf(origem);
  await limite(origem);
  await Promise.all([navegador(origem), emHttps()]);
} catch (error) {
  problemas.push(error.message);
} finally {
  for (const servidor of servidores) servidor.kill();
  smtp.close();
  api.fechar();
  await mestre.query(`drop database ${banco} with (force)`);
  await mestre.end();
}

if (problemas.length > 0) {
  console.error(`verify-auth: ${problemas.length} problema(s)`);
  for (const problema of problemas) console.error(`- ${problema}`);
  process.exit(1);
}
console.log(`verify-auth: ${feitas} checagens sem problema`);
