// Confere o site estático gerado em dist/:
// 1. as 11 rotas da v1 existem e usam lang="pt-BR";
// 2. nenhum arquivo carrega script, estilo, fonte ou imagem de outro domínio
//    (sem rastreadores nem CDN de terceiros).
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SLUGS = ['dipdv', 'livraria-missional', 'audiobook', 'game-time', 'erp-fretes'];
const ROUTES = [
  '',
  ...SLUGS.map((slug) => `cases/${slug}/`),
  ...SLUGS.map((slug) => `prototipos/${slug}/`),
];

const REMOTE = String.raw`["'\x60]?(?:(?:https?|wss?):)?\/\/`;

// Atributos, regras CSS e chamadas JS que fazem o navegador baixar algo de outro domínio.
const EXTERNAL_LOAD = [
  new RegExp(String.raw`<script[^>]*\ssrc=${REMOTE}`, 'i'),
  new RegExp(
    String.raw`<(?:img|iframe|source|video|audio|embed|object)[^>]*\s(?:src|data)=${REMOTE}`,
    'i',
  ),
  new RegExp(String.raw`@import\s+(?:url\()?\s*${REMOTE}`, 'i'),
  new RegExp(String.raw`url\(\s*${REMOTE}`, 'i'),
  new RegExp(String.raw`\bimport\s*\(?\s*["'\x60](?:(?:https?):)?\/\/`, 'i'),
  new RegExp(String.raw`\bfrom\s*["'\x60](?:(?:https?):)?\/\/`, 'i'),
  new RegExp(
    String.raw`\b(?:fetch|sendBeacon|importScripts|WebSocket|EventSource)\s*\(\s*${REMOTE}`,
    'i',
  ),
];

// <link> só baixa algo com estes rel; canonical e alternate são apenas metadados.
const LOADING_LINK_REL =
  /\brel=["']?[^"'>]*\b(?:stylesheet|preload|modulepreload|prefetch|preconnect|dns-prefetch|icon|manifest)\b/i;
const EXTERNAL_HREF = new RegExp(String.raw`\shref=${REMOTE}`, 'i');

function findExternalLinks(text) {
  return (text.match(/<link\b[^>]*>/gi) ?? []).filter(
    (tag) => LOADING_LINK_REL.test(tag) && EXTERNAL_HREF.test(tag),
  );
}

const problems = [];

for (const route of ROUTES) {
  const file = join(DIST, route, 'index.html');
  let html;
  try {
    html = await readFile(file, 'utf8');
  } catch {
    problems.push(`rota /${route} não foi gerada (${relative(DIST, file)} ausente)`);
    continue;
  }
  if (!/<html[^>]*\slang="pt-BR"/.test(html)) {
    problems.push(`rota /${route} sem <html lang="pt-BR">`);
  }
}

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else yield path;
  }
}

let scanned = 0;
for await (const file of walk(DIST)) {
  if (!/\.(html|css|js|mjs)$/.test(file)) continue;
  scanned += 1;
  const text = await readFile(file, 'utf8');
  for (const pattern of EXTERNAL_LOAD) {
    const match = text.match(pattern);
    if (match) problems.push(`${relative(DIST, file)} carrega recurso externo: ${match[0]}`);
  }
  for (const tag of findExternalLinks(text)) {
    problems.push(`${relative(DIST, file)} carrega recurso externo: ${tag}`);
  }
}

if (problems.length > 0) {
  console.error(`verify-dist: ${problems.length} problema(s)`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(
  `verify-dist: ${ROUTES.length} rotas com lang="pt-BR"; ${scanned} arquivos sem recurso externo`,
);
