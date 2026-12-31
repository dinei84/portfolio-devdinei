// Build de medição (T-21): o mesmo site, mais a página de referência, numa pasta temporária.
// Sem ela no dist/, a referência some quando a última tarefa T-11 a T-15 trocar o contador.
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'astro';
import { REFERENCE_ROUTE } from './measure.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * Gera o site e devolve a pasta (quem chama apaga). `extraRoutes` serve aos testes:
 * `[{ pattern: '/prototipos/x', entrypoint: '/caminho/pagina.astro' }]`.
 */
export async function buildForSize({ extraRoutes = [] } = {}) {
  // Dentro de node_modules: ignorada por git, lint e Prettier, e acha as dependências do build.
  const cache = `${ROOT}node_modules/.cache/size/`;
  await mkdir(cache, { recursive: true });
  const outDir = await mkdtemp(cache);

  const routes = [
    {
      pattern: `/${REFERENCE_ROUTE}`,
      entrypoint: fileURLToPath(new URL('./referencia.astro', import.meta.url)),
    },
    ...extraRoutes,
  ];

  // Com outro NODE_ENV, o React entraria na versão de desenvolvimento, bem maior.
  process.env.NODE_ENV = 'production';
  try {
    await build({
      root: ROOT,
      outDir,
      // Com adaptador, o Astro separa client/ e server/: aqui o que se mede fica na raiz.
      build: { client: './', server: './.servidor/' },
      base: '/', // os caminhos do HTML viram caminhos dentro da pasta
      logLevel: 'error',
      integrations: [
        {
          name: 'medicao-de-js',
          hooks: {
            'astro:config:setup': ({ injectRoute }) => routes.forEach((r) => injectRoute(r)),
          },
        },
      ],
    });
  } catch (error) {
    await rm(outDir, { recursive: true, force: true });
    throw error;
  }
  return outDir;
}
