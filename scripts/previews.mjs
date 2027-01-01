// Gera src/assets/previews/<slug>-{desktop,mobile}.png a partir dos protótipos do próprio site.
// Uso: npm run previews   (depois de mudar um protótipo; precisa de build antes, já incluído)
import { join } from 'node:path';
import { launchChrome, ROOT, serveDist, slugs } from './site.mjs';

const FORMATOS = [
  {
    nome: 'desktop',
    viewport: { width: 1246, height: 1000 },
    recorte: { width: 1180, height: 740 },
  },
  { nome: 'mobile', viewport: { width: 424, height: 1000 }, recorte: { width: 390, height: 780 } },
];

/** Protótipos cuja melhor imagem não é a tela inicial: leva até o estado a fotografar. */
const PREPARO = {
  // Joga a vez do visitante e fotografa a vez seguinte, com o desenho da Bia pronto.
  async gamefamily(page) {
    const app = page.locator('.gf-tela--anfitriao');
    await app.getByRole('button', { name: 'Começar partida' }).click();
    await app.locator('.word-card').first().click();
    await app.getByRole('button', { name: 'PRONTO!' }).click();
    const folha = app.locator('canvas').nth(1);
    await folha.scrollIntoViewIfNeeded();
    const { x, y, width, height } = await folha.boundingBox();
    await page.mouse.move(x + width * 0.3, y + height * 0.3);
    await page.mouse.down();
    await page.mouse.move(x + width * 0.7, y + height * 0.7, { steps: 8 });
    await page.mouse.up();
    const continuar = app.getByRole('button', { name: 'Continuar agora' });
    for (let i = 0; i < 90 && !(await continuar.isVisible()); i += 1) await page.clock.runFor(1000);
    await continuar.click();
    for (let i = 0; i < 20; i += 1) await page.clock.runFor(1000);
    await page.evaluate(() => {
      document.activeElement?.blur();
      window.scrollTo(0, 0);
    });
  },
};

const site = await serveDist();
const chrome = await launchChrome();
try {
  await Promise.all(
    slugs().flatMap((slug) =>
      FORMATOS.map(async ({ nome, viewport, recorte }) => {
        const page = await chrome.newPage({
          viewport,
          deviceScaleFactor: 2,
          reducedMotion: 'reduce',
        });
        const preparo = PREPARO[slug];
        if (preparo) await page.clock.install();
        await page.goto(`${site.origin}/prototipos/${slug}/`, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);
        if (preparo) await preparo(page);
        // Recorta só o app: some o que é do site (cabeçalho, aviso) e a página cresce à vontade.
        const box = await page.locator('[data-proto-app]').boundingBox();
        // Fim da janela = fim do recorte: barras presas ao rodapé saem no lugar certo.
        const height = Math.round(box.y + Math.min(recorte.height, box.height));
        await page.setViewportSize({ width: viewport.width, height });
        if (preparo) await page.clock.runFor(200);
        else await page.waitForTimeout(200);
        await page.screenshot({
          path: join(ROOT, `src/assets/previews/${slug}-${nome}.png`),
          fullPage: true,
          clip: {
            x: box.x,
            y: box.y,
            width: Math.min(recorte.width, box.width),
            height: Math.min(recorte.height, box.height),
          },
        });
        await page.close();
      }),
    ),
  );
  console.log(`previews: ${slugs().length} projetos, desktop e celular`);
} finally {
  await chrome.close();
  site.close();
}
