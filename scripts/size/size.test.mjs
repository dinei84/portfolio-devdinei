// @vitest-environment node
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { gzipSync } from 'node:zlib';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  compare,
  formatTable,
  LIMIT_BYTES,
  loadedJs,
  measurePrototypes,
  pathsInJs,
  scriptsInHtml,
} from './measure.mjs';

const gzip = (text) => gzipSync(text, { level: 9 }).length;

describe('scriptsInHtml', () => {
  it('acha script, modulepreload, ilha e script embutido', () => {
    const { urls, inline } = scriptsInHtml(`
      <link rel="modulepreload" href="/a.js"><link rel="preload" as="script" href="/b.js">
      <link rel="preload" as="font" href="/f.woff2"><link rel="stylesheet" href="/c.css">
      <script type="module" src="/d.js"></script><script>let x=1</script>
      <script type="application/ld+json">{"a":1}</script>
      <astro-island component-url="/i.js" renderer-url="/r.js" before-hydration-url="/h.js"></astro-island>`);
    expect(urls.sort()).toEqual(['/a.js', '/b.js', '/d.js', '/h.js', '/i.js', '/r.js']);
    expect(inline).toEqual(['let x=1']);
  });

  it('acha ilha dentro de <template>', () => {
    const html = '<template><astro-island component-url="/i.js"></astro-island></template>';
    expect(scriptsInHtml(html).urls).toEqual(['/i.js']);
  });
});

describe('pathsInJs', () => {
  it('acha import estático, reexportação, import sem nome e import sob demanda', () => {
    const code = 'import{a}from"./a.js";export*from"./b.js";import"./c.js";import(`./d.js`);';
    expect(pathsInJs(code).imports).toEqual(['./a.js', './b.js', './c.js', './d.js']);
  });

  it('não confunde chamada comum com import', () => {
    expect(pathsInJs('Array.from("/abc");x.from("react")').imports).toEqual([]);
  });
});

describe('medição num build montado à mão', () => {
  let dir;
  afterEach(() => rm(dir, { recursive: true, force: true }));

  /** Monta uma pasta de build: `{ caminho: conteúdo }`. */
  async function site(files) {
    dir = await mkdtemp(join(tmpdir(), 'size-'));
    for (const [path, content] of Object.entries(files)) {
      await mkdir(dirname(join(dir, path)), { recursive: true });
      await writeFile(join(dir, path), content);
    }
    return dir;
  }

  const page = (component) =>
    `<astro-island component-url="/_astro/${component}" renderer-url="/_astro/react.js"></astro-island>`;
  const base = {
    'ref/index.html': page('exemplo.js'),
    '_astro/exemplo.js': 'import"./shell.js";exemplo()',
    '_astro/shell.js': 'import"./react.js";shell()',
    '_astro/react.js': 'react()',
  };

  it('segue os imports em cadeia e desconta o que a referência carrega', async () => {
    const files = {
      ...base,
      'prototipos/x/index.html': page('x.js'),
      '_astro/x.js': 'import"./shell.js";import"./dominio.js";new Worker("/_astro/w.js")',
      '_astro/dominio.js': 'import"./x.js";dominio()',
      '_astro/w.js': 'worker()',
    };
    const [row] = await measurePrototypes(await site(files), 'ref');
    const own = ['_astro/dominio.js', '_astro/w.js', '_astro/x.js'];
    expect(row.files.sort()).toEqual(own);
    expect(row.exclusive).toBe(own.reduce((total, file) => total + gzip(files[file]), 0));
    expect(row.total).toBe(
      row.exclusive + gzip(files['_astro/shell.js']) + gzip(files['_astro/react.js']),
    );
    expect(row.status).toBe('ok');
  });

  it('conta o que só está na lista de pré-carga do Vite', async () => {
    await site({
      ...base,
      'prototipos/x/index.html': page('x.js'),
      '_astro/x.js': 'const d=["_astro/lista.js","_astro/x.css"]',
      '_astro/lista.js': 'lista()',
    });
    expect([...(await loadedJs(dir, 'prototipos/x')).keys()]).toContain('_astro/lista.js');
  });

  it('página com o contador de exemplo fica pendente', async () => {
    await site({ ...base, 'prototipos/x/index.html': page('exemplo.js') });
    const [row] = await measurePrototypes(dir, 'ref');
    expect(row).toMatchObject({ status: 'pendente', exclusive: 0 });
    expect(row.total).toBeGreaterThan(0);
  });

  it('vislumbre com mais de 50 KB exclusivos fica acima do limite', async () => {
    await site({
      ...base,
      'prototipos/leve/index.html': page('leve.js'),
      '_astro/leve.js': 'leve()',
      'prototipos/pesado/index.html': page('pesado.js'),
      '_astro/pesado.js': `x="${randomBytes(60 * 1024).toString('base64')}"`,
    });
    const rows = await measurePrototypes(dir, 'ref');
    expect(rows.map((row) => [row.slug, row.status])).toEqual([
      ['leve', 'ok'],
      ['pesado', 'acima do limite'],
    ]);
  });

  it('falha, em vez de contar a menos, se um arquivo não existe', async () => {
    await site({ ...base, 'prototipos/x/index.html': page('sumiu.js') });
    await expect(measurePrototypes(dir, 'ref')).rejects.toThrow('sumiu.js');
  });

  it('falha se a referência não carrega JS', async () => {
    await site({ ...base, 'ref/index.html': '<p>vazia</p>', 'prototipos/x/index.html': '' });
    await expect(measurePrototypes(dir, 'ref')).rejects.toThrow('referência');
  });
});

describe('limite e tabela', () => {
  it('50 KB exatos passam; 1 byte a mais, não', () => {
    const status = (bytes) => compare(new Map([['x.js', bytes]]), new Map()).status;
    expect(LIMIT_BYTES).toBe(51200);
    expect(status(LIMIT_BYTES)).toBe('ok');
    expect(status(LIMIT_BYTES + 1)).toBe('acima do limite');
  });

  it('mostra exclusivo e total em KB por slug', () => {
    const output = formatTable([{ slug: 'dipdv', exclusive: 1536, total: 73728, status: 'ok' }]);
    expect(output).toMatch(/dipdv\s+1,50 KB\s+72,00 KB\s+ok/);
  });
});

describe('build real com um vislumbre de teste', () => {
  let dir;
  let rows;

  beforeAll(async () => {
    const entrypoint = fileURLToPath(new URL('./fixtures/vislumbre.astro', import.meta.url));
    const options = { extraRoutes: [{ pattern: '/prototipos/teste', entrypoint }] };
    // Processo separado, como no `npm run size`: o Vitest não expõe a API de build do Astro.
    const code = `import { buildForSize } from ${JSON.stringify(new URL('./build.mjs', import.meta.url))};
      process.stdout.write('\\n' + (await buildForSize(${JSON.stringify(options)})));`;
    const { stdout } = await promisify(execFile)(process.execPath, [
      '--input-type=module',
      '--eval',
      code,
    ]);
    dir = stdout.trim().split('\n').at(-1);
    rows = await measurePrototypes(dir);
  }, 60_000);
  afterAll(() => dir && rm(dir, { recursive: true, force: true }));

  const codeOf = async (files) =>
    (await Promise.all(files.map((file) => readFile(join(dir, file), 'utf8')))).join('\n');

  it('o exclusivo traz só o código do vislumbre, inclusive o carregado sob demanda', async () => {
    const row = rows.find(({ slug }) => slug === 'teste');
    const own = await codeOf(row.files);
    expect(own).toContain('codigo-proprio-do-vislumbre');
    expect(own).toContain('codigo-carregado-sob-demanda');
    expect(row.exclusive).toBeLessThan(3 * 1024);
    expect(row.status).toBe('ok');
  });

  it('React, PrototypeShell e InfoTip ficam fora do exclusivo e dentro do total', async () => {
    const row = rows.find(({ slug }) => slug === 'teste');
    const loaded = [...(await loadedJs(dir, 'prototipos/teste')).keys()];
    const own = await codeOf(row.files);
    const shared = await codeOf(
      loaded.filter((key) => key.endsWith('.js') && !row.files.includes(key)),
    );
    // Trechos que sobrevivem à minificação: react-dom, react, PrototypeShell e InfoTip.
    for (const mark of [
      '__reactContainer$',
      'react.transitional.element',
      'Protótipo reiniciado',
      'infotip:open',
    ]) {
      expect(shared).toContain(mark);
      expect(own).not.toContain(mark);
    }
    expect(row.total - row.exclusive).toBeGreaterThan(60 * 1024);
  });
});
