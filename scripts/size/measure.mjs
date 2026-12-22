// Regras da medição de JS por vislumbre (T-21, CA-17).
// Exclusivo = o que a página carrega e a página de referência não carrega.
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { JSDOM } from 'jsdom';

const KB = 1024;
export const LIMIT_BYTES = 50 * KB;
/** Rota da página de exemplo no build de medição (scripts/size/build.mjs). */
export const REFERENCE_ROUTE = 'referencia-da-medicao';

const ORIGIN = 'http://site.invalid';
const ISLAND_URLS = ['component-url', 'renderer-url', 'before-hydration-url'];
const JS_TYPES = new Set(['', 'module', 'text/javascript', 'application/javascript']);

/** Arquivos de JS e scripts embutidos que o HTML carrega. */
export function scriptsInHtml(html) {
  const urls = [];
  const inline = [];
  const visit = (root) => {
    for (const script of root.querySelectorAll('script')) {
      if (!JS_TYPES.has((script.getAttribute('type') ?? '').trim().toLowerCase())) continue;
      const src = script.getAttribute('src');
      if (src) urls.push(src);
      else if (script.textContent.trim()) inline.push(script.textContent);
    }
    for (const link of root.querySelectorAll(
      'link[rel~="modulepreload" i], link[rel~="preload" i][as="script" i]',
    )) {
      const href = link.getAttribute('href');
      if (href) urls.push(href);
    }
    for (const island of root.querySelectorAll('astro-island')) {
      for (const attr of ISLAND_URLS) {
        const url = island.getAttribute(attr);
        if (url) urls.push(url);
      }
    }
    // O Astro guarda em <template> os slots que a ilha não mostrou; pode haver ilha lá dentro.
    for (const template of root.querySelectorAll('template')) visit(template.content);
  };
  visit(new JSDOM(html).window.document);
  return { urls, inline };
}

// Só `import` aceita parêntese: `Array.from("/x")` não é import.
const IMPORT = /\b(?:from\s*|import\s*\(?\s*)(["'`])(\.{0,2}\/[^"'`]+)\1/g;
const JS_PATH = /(["'`])([^"'`\s\\]+\.m?js)\1/g;

/**
 * Caminhos de JS citados no código. `imports` tem de existir no build. `mentions` pega o resto
 * (workers, lista de pré-carga do Vite) e só conta se o arquivo existir.
 */
export function pathsInJs(code) {
  return {
    imports: [...code.matchAll(IMPORT)].map((m) => m[2]),
    mentions: [...code.matchAll(JS_PATH)].map((m) => m[2]),
  };
}

/** Caminho dentro do build, ou `undefined` se for de outro domínio (o verify:dist barra). */
function toFile(url, importer) {
  const resolved = new URL(url, `${ORIGIN}/${importer}`);
  if (resolved.origin !== ORIGIN) return undefined;
  return decodeURIComponent(resolved.pathname).slice(1);
}

const gzipSize = (content) => gzipSync(content, { level: 9 }).length;

/**
 * Todo o JS de uma página, inclusive o carregado sob demanda.
 * Devolve `Map<arquivo ou script embutido, bytes em gzip>`.
 */
export async function loadedJs(dir, route) {
  const page = `${route}/index.html`;
  const { urls, inline } = scriptsInHtml(await readFile(join(dir, page), 'utf8'));
  const loaded = new Map();

  const add = async (url, importer, { required }) => {
    const file = toFile(url, importer);
    if (file === undefined || loaded.has(file)) return;
    let code;
    try {
      code = await readFile(join(dir, file), 'utf8');
    } catch {
      if (required) throw new Error(`${importer} carrega ${url}, que não existe no build`);
      return;
    }
    loaded.set(file, gzipSize(code));
    await follow(code, file);
  };

  const follow = async (code, importer) => {
    const { imports, mentions } = pathsInJs(code);
    for (const url of imports) await add(url, importer, { required: true });
    for (const url of mentions) {
      await add(url, importer, { required: false });
      // A lista de pré-carga do Vite usa caminhos a partir da raiz, sem a barra.
      if (/^\w/.test(url)) await add(`/${url}`, importer, { required: false });
    }
  };

  for (const code of inline) {
    loaded.set(`embutido: ${code}`, gzipSize(code));
    await follow(code, page);
  }
  for (const url of urls) await add(url, page, { required: true });
  return loaded;
}

const sum = (sizes) => sizes.reduce((total, size) => total + size, 0);

/** Compara a página com a referência. Sem JS próprio, ainda não há vislumbre: "pendente". */
export function compare(page, reference) {
  const own = [...page].filter(([key]) => !reference.has(key));
  const exclusive = sum(own.map(([, size]) => size));
  const status = own.length === 0 ? 'pendente' : exclusive > LIMIT_BYTES ? 'acima do limite' : 'ok';
  return { files: own.map(([key]) => key), exclusive, total: sum([...page.values()]), status };
}

/** Mede todas as páginas `/prototipos/<slug>` do build. */
export async function measurePrototypes(dir, referenceRoute = REFERENCE_ROUTE) {
  const reference = await loadedJs(dir, referenceRoute);
  if (![...reference.keys()].some((key) => key.endsWith('.js'))) {
    throw new Error('a página de referência não carrega nenhum arquivo de JS');
  }
  const entries = await readdir(join(dir, 'prototipos'), { withFileTypes: true });
  const slugs = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name);
  if (slugs.length === 0) throw new Error('nenhuma página em /prototipos/');

  const rows = [];
  for (const slug of slugs.sort()) {
    rows.push({ slug, ...compare(await loadedJs(dir, `prototipos/${slug}`), reference) });
  }
  return rows;
}

const formatKb = (bytes) => `${(bytes / KB).toFixed(2).replace('.', ',')} KB`;

/** Tabela para o terminal e o log da CI. */
export function formatTable(rows) {
  const lines = [
    ['vislumbre', 'exclusivo', 'total', 'situação'],
    ...rows.map((r) => [r.slug, formatKb(r.exclusive), formatKb(r.total), r.status]),
  ];
  const widths = [0, 1, 2].map((col) => Math.max(...lines.map((line) => line[col].length)));
  return lines
    .map(([slug, exclusive, total, status]) =>
      [
        slug.padEnd(widths[0]),
        exclusive.padStart(widths[1]),
        total.padStart(widths[2]),
        status,
      ].join('  '),
    )
    .join('\n');
}
