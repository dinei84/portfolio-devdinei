// Confere o site estático gerado em dist/client/:
// 1. as rotas da home, da lista de projetos, dos cases e dos protótipos existem e usam lang="pt-BR";
// 2. nenhum arquivo carrega script, estilo, fonte, imagem, vídeo, formulário
//    ou redirecionamento de outro domínio (sem rastreadores nem CDN de terceiros).
//    Fontes servidas pelo próprio site (dist/_astro/*.woff2) são aceitas.
// 3. a home e as páginas de case não carregam JavaScript de framework: sem ilha do Astro,
//    sem <script src> nem modulepreload, e o script embutido não traz React.
// 4. o rótulo antigo "Testar vislumbre" não aparece em nenhuma página (SPEC rev. 5).
// 5. o aviso do protótipo (SPEC §5.2) está só nas páginas de protótipo; as de projeto privado
//    não citam o GitHub (CA-11).
// 6. o bloco de contato (id="contato") está em todas as rotas; os links de contato são só o telefone,
//    o Instagram e o LinkedIn aprovados, e não há e-mail no HTML (RF5, CA-11). Não pega telefone nem nome de
//    perfil escrito como texto comum, link de rede fora de CONTATO_HREF nem e-mail com a arroba em
//    código HTML.
// Regras em scripts/external-loads.mjs (com testes).
import { readFile, readdir } from 'node:fs/promises';
import { extname, join, relative } from 'node:path';
import { findExternalLoads } from './external-loads.mjs';

const DIST = new URL('../dist/client/', import.meta.url).pathname;
const SLUGS = ['dipdv', 'livraria-missional', 'gamefamily', 'audiobook', 'game-time', 'erp-fretes'];
const PRIVADOS = ['dipdv', 'livraria-missional'];
const CONTATOS = [
  'tel:+5547999527711',
  'https://instagram.com/devdinei',
  'https://www.linkedin.com/in/dinei-pita-6533b969',
];
const CONTATO_HREF =
  /^(?:tel|mailto|sms|whatsapp|tg):|\/\/(?:[\w-]+\.)*(?:instagram|whatsapp|facebook|linkedin|twitter|x|telegram|threads)\.(?:com|net|org)\b|\/\/(?:wa|t|m)\.me\b/i;
const EMAIL = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}\b/gi;
const ROUTES = [
  '',
  'projetos/',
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
  const blocos = html.split('id="contato"').length - 1;
  if (blocos !== 1) problems.push(`rota /${route} tem ${blocos} bloco(s) id="contato", esperado 1`);
  const hrefs = [...html.matchAll(/\shref="([^"]*)"/g)].map((m) => m[1]);
  const contatos = hrefs.filter((href) => CONTATO_HREF.test(href));
  if (contatos.join() !== CONTATOS.join()) {
    problems.push(
      `rota /${route} tem contatos fora do aprovado: ${contatos.join(', ') || 'nenhum'}`,
    );
  }
  for (const [email] of html.matchAll(EMAIL)) {
    // example.com e .test são reservados para exemplos: aparecem como dado fictício nos protótipos.
    if (!/(?:@example\.com|\.test)$/i.test(email))
      problems.push(`rota /${route} cita e-mail: ${email}`);
  }
  const avisos = html.split('class="proto-notice"').length - 1;
  const esperados = route.startsWith('prototipos/') ? 1 : 0;
  if (avisos !== esperados) {
    problems.push(`rota /${route} tem ${avisos} aviso(s) do protótipo, esperado ${esperados}`);
  }
  if (PRIVADOS.some((slug) => route === `prototipos/${slug}/`) && /github\.com/i.test(html)) {
    problems.push(`rota /${route} é de projeto privado e cita github.com`);
  }
}

// Só o botão de tema e o menu levam script, embutido na página (T-03 e T-05: sem framework na home e nos cases).
for (const route of ['', 'projetos/', ...SLUGS.map((slug) => `cases/${slug}/`)]) {
  let html;
  try {
    html = await readFile(join(DIST, route, 'index.html'), 'utf8');
  } catch {
    continue; // já registrado acima
  }
  if (/<astro-island|<astro-slot/i.test(html))
    problems.push(`/${route} tem ilha do Astro (JS de framework)`);
  if (/<script\b[^>]*\ssrc\s*=/i.test(html)) problems.push(`/${route} carrega arquivo de script`);
  if (/rel\s*=\s*["']?modulepreload/i.test(html)) problems.push(`/${route} pré-carrega módulo JS`);
  const inline = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((m) => m[1])
    .join('\n');
  if (/react|createRoot|hydrateRoot/i.test(inline)) problems.push(`/${route} traz React no script`);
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
  if (/testar\s+vislumbre/i.test(text)) {
    problems.push(`${relative(DIST, file)} usa o rótulo antigo "Testar vislumbre"`);
  }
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
  `verify-dist: ${ROUTES.length} rotas com lang="pt-BR"; home, projetos e ${SLUGS.length} cases sem JS de framework; links de contato só os aprovados; ${scanned} arquivos sem recurso externo; ${localFonts} fontes locais`,
);
