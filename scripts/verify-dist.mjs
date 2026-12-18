// Confere o site estático gerado em dist/:
// 1. as 11 rotas da v1 existem e usam lang="pt-BR";
// 2. nenhum arquivo carrega script, estilo, fonte, imagem, vídeo, formulário
//    ou redirecionamento de outro domínio (sem rastreadores nem CDN de terceiros).
//    Fontes servidas pelo próprio site (dist/_astro/*.woff2) são aceitas.
// Regras em scripts/external-loads.mjs (com testes).
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { findExternalLoads } from './external-loads.mjs';

const DIST = new URL('../dist/', import.meta.url).pathname;
const SLUGS = ['dipdv', 'livraria-missional', 'audiobook', 'game-time', 'erp-fretes'];
const ROUTES = [
  '',
  ...SLUGS.map((slug) => `cases/${slug}/`),
  ...SLUGS.map((slug) => `prototipos/${slug}/`),
];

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
let localFonts = 0;
for await (const file of walk(DIST)) {
  if (file.endsWith('.woff2')) localFonts += 1;
  if (!/\.(html|css|js|mjs)$/.test(file)) continue;
  scanned += 1;
  const text = await readFile(file, 'utf8');
  for (const load of findExternalLoads(text, { html: extname(file) === '.html' })) {
    problems.push(`${relative(DIST, file)} carrega recurso externo: ${load}`);
  }
}

if (problems.length > 0) {
  console.error(`verify-dist: ${problems.length} problema(s)`);
  for (const problem of problems) console.error(`- ${problem}`);
  process.exit(1);
}

console.log(
  `verify-dist: ${ROUTES.length} rotas com lang="pt-BR"; ${scanned} arquivos sem recurso externo; ${localFonts} fontes locais`,
);
