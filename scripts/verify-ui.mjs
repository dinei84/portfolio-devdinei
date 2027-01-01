// Confere o site gerado (dist/) num Chrome sem janela:
// - CA-12: sem rolagem horizontal em 360, 768, 1024 e 1440 px;
// - CA-13: regras WCAG A/AA do axe (contraste, nomes, papéis) nos temas claro e escuro;
//          foco visível em todo controle alcançado pelo Tab;
// - CA-09, CA-10: todo protótipo reinicia e não acessa a rede depois de carregado;
// - nenhum erro no console, nenhum recurso de outro domínio.
// Uso: npm run build && npm run verify:ui   (CHROME_PATH aponta outro navegador, se preciso)
import { createRequire } from 'node:module';
import { launchChrome, serveDist, slugs } from './site.mjs';

const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const WIDTHS = [360, 768, 1024, 1440];
const PARALELO = 10;
const projetos = slugs();
const rotas = [
  '/',
  '/projetos/',
  ...projetos.map((slug) => `/cases/${slug}/`),
  ...projetos.map((slug) => `/prototipos/${slug}/`),
];

const site = await serveDist();
const chrome = await launchChrome();
const problemas = [];

async function abrir(rota, { width = 1280, colorScheme = 'light' } = {}) {
  const context = await chrome.newContext({
    viewport: { width, height: 900 },
    colorScheme,
    reducedMotion: 'reduce',
  });
  const page = await context.newPage();
  const onde = `${rota} (${width}px, ${colorScheme})`;
  page.on('pageerror', (error) => problemas.push(`${onde}: erro de JS: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') problemas.push(`${onde}: console: ${message.text()}`);
  });
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(site.origin) && !/^(data|blob):/.test(url)) {
      problemas.push(`${onde}: recurso externo ${url}`);
    }
  });
  await page.goto(site.origin + rota, { waitUntil: 'load' });
  // Ilhas hidratadas e fontes prontas: daqui em diante a página está em uso.
  await page.waitForFunction(() => !document.querySelector('astro-island[ssr]'));
  await page.evaluate(() => document.fonts.ready);
  return { page, onde, fechar: () => context.close() };
}

async function larguras(rota) {
  const { page, fechar } = await abrir(rota);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    const sobra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    if (sobra > 0) problemas.push(`${rota} (${width}px): rolagem horizontal de ${sobra}px`);
  }
  await fechar();
}

async function acessibilidade(rota, colorScheme, width) {
  const { page, onde, fechar } = await abrir(rota, { colorScheme, width });
  await page.addScriptTag({ path: AXE });
  const violacoes = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'],
    });
    return violations.map(({ id, nodes }) => ({
      id,
      alvos: nodes
        .slice(0, 4)
        .map((node) => `${node.target.join(' ')} ${node.any[0]?.message ?? ''}`),
    }));
  });
  for (const { id, alvos } of violacoes) {
    problemas.push(`${onde}: axe ${id}\n    ${alvos.join('\n    ')}`);
  }
  await fechar();
}

async function foco(rota) {
  const { page, fechar } = await abrir(rota);
  for (let i = 0; i < 80; i += 1) {
    await page.keyboard.press('Tab');
    const alvo = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const temAnel = (no) => {
        const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(no);
        return (
          (outlineStyle !== 'none' && parseFloat(outlineWidth) >= 2) || /inset/.test(boxShadow)
        );
      };
      // O anel pode estar no próprio controle ou no cartão/campo que o envolve.
      const visivel = [el, el.parentElement, el.parentElement?.parentElement].some(
        (no) => no && temAnel(no),
      );
      return {
        visivel,
        nome: `${el.tagName} "${(el.ariaLabel ?? el.textContent).trim().slice(0, 40)}"`,
      };
    });
    if (!alvo) break;
    if (!alvo.visivel) problemas.push(`${rota}: foco invisível em ${alvo.nome}`);
  }
  await fechar();
}

async function reiniciar(slug) {
  const { page, onde, fechar } = await abrir(`/prototipos/${slug}/`);
  const pedidos = [];
  page.on('request', (request) => pedidos.push(request.url()));
  const app = page.locator('[data-proto-app]');
  const inicial = await app.innerText();
  // Mexe nos primeiros controles do app e confere que "Reiniciar" desfaz tudo.
  for (const botao of (await app.locator('button:enabled:visible').all()).slice(0, 8)) {
    await botao.click({ timeout: 500 }).catch(() => undefined);
  }
  await page.getByRole('button', { name: 'Reiniciar', exact: true }).click();
  await page.waitForTimeout(100);
  if ((await app.innerText()) !== inicial) problemas.push(`${onde}: "Reiniciar" não desfaz tudo`);
  const rede = pedidos.filter((url) => !/^(data|blob):/.test(url) && !/\.woff2$/.test(url));
  if (rede.length > 0) problemas.push(`${onde}: acesso à rede no uso: ${rede.join(', ')}`);
  await fechar();
}

const tarefas = [
  ...rotas.flatMap((rota) => [
    () => larguras(rota),
    () => foco(rota),
    () => acessibilidade(rota, 'light', 1280),
    () => acessibilidade(rota, 'dark', 390),
  ]),
  ...projetos.map((slug) => () => reiniciar(slug)),
];
const total = tarefas.length;
try {
  await Promise.all(
    Array.from({ length: PARALELO }, async () => {
      for (let tarefa = tarefas.shift(); tarefa; tarefa = tarefas.shift()) await tarefa();
    }),
  );
} finally {
  await chrome.close();
  site.close();
}

if (problemas.length > 0) {
  console.error(`verify-ui: ${problemas.length} problema(s)`);
  for (const problema of problemas) console.error(`- ${problema}`);
  process.exit(1);
}
console.log(`verify-ui: ${rotas.length} páginas, ${total} checagens sem problema`);
