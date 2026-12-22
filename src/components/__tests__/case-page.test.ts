// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import CasePage from '../../pages/cases/[slug].astro';
import { PROJECTS, findProject } from '../../lib/projects';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

async function renderCase(slug: string, project = findProject(slug)): Promise<Document> {
  const html = await container.renderToString(CasePage, {
    params: { slug },
    props: { project },
  });
  return new JSDOM(html).window.document;
}

describe('página de case (RF2)', () => {
  it.each(PROJECTS.map((project) => project.slug))(
    '%s tem as seções, na ordem e com número',
    async (slug) => {
      const doc = await renderCase(slug);
      const sections = [...doc.querySelectorAll('main section')].map((section) => [
        section.id,
        section.querySelector('h2')?.textContent?.trim(),
      ]);
      expect(sections).toEqual([
        ['problema', 'Problema'],
        ['como-funciona', 'Como funciona'],
        ['decisao-tecnica', 'Decisão técnica'],
        ['stack', 'Stack'],
        ['status', 'Status'],
        ['prototipo', 'Protótipo'],
      ]);
      const numbers = [...doc.querySelectorAll('main section > div:first-child > span')].map(
        (span) => span.textContent?.trim(),
      );
      expect(numbers).toEqual(['01', '02', '03', '04', '05', '06']);
    },
  );

  it('cabeçalho: trilha, h1, tipo, status, stack e botão de protótipo', async () => {
    const doc = await renderCase('audiobook');
    expect(doc.querySelectorAll('h1')).toHaveLength(1);
    expect(doc.querySelector('h1')?.textContent?.trim()).toBe('App de audiobook');
    const crumbs = [...doc.querySelectorAll('nav[aria-label="Trilha"] li')].map((li) =>
      li.textContent?.trim(),
    );
    expect(crumbs).toEqual(['Início', 'App de audiobook']);
    expect(doc.querySelector('nav[aria-label="Trilha"] [aria-current="page"]')).not.toBeNull();
    expect(doc.body.textContent).toContain('App pessoal com IA');
    expect(doc.querySelector('[data-status="construcao"]')?.textContent?.trim()).toBe(
      'Em construção',
    );
    const stack = [...doc.querySelectorAll('ul[aria-label="Stack"] li')].map((li) =>
      li.textContent?.trim(),
    );
    expect(stack).toEqual(['Python', 'PyMuPDF', 'Kokoro TTS']);
    const cta = [...doc.querySelectorAll('main header a')].find((a) =>
      a.textContent?.includes('Testar protótipo'),
    );
    expect(cta?.getAttribute('href')).toBe('/prototipos/audiobook/');
  });

  it.each(PROJECTS.map((project) => [project.slug, project.name]))(
    '%s: os links do protótipo dizem "Testar protótipo" e levam o nome do projeto (RF2)',
    async (slug, name) => {
      const doc = await renderCase(slug);
      const links = [...doc.querySelectorAll('main a[href*="/prototipos/"]')];
      expect(links).toHaveLength(2); // cabeçalho e seção 06
      for (const link of links) {
        expect(link.getAttribute('href')).toBe(`/prototipos/${slug}/`);
        expect(link.textContent?.replace(/\s+/g, ' ').trim()).toBe(`Testar protótipo de ${name}`);
        link.querySelector('.sr-only')?.remove();
        expect(link.textContent?.trim()).toBe('Testar protótipo');
      }
    },
  );

  it('decisão técnica: lista de 2 a 3 desafios com título e descrição', async () => {
    const doc = await renderCase('dipdv');
    const desafios = doc.querySelectorAll('#decisao-tecnica ol > li');
    expect(desafios.length).toBeGreaterThanOrEqual(2);
    expect(desafios.length).toBeLessThanOrEqual(3);
    for (const desafio of desafios) {
      expect(desafio.querySelector('h3')?.textContent?.trim()).toBeTruthy();
      expect(desafio.querySelector('p')?.textContent?.trim()).toBeTruthy();
    }
  });

  it('só mostra "Ver repositório" quando há link público', async () => {
    const sem = await renderCase('game-time');
    expect(sem.body.textContent).not.toContain('Ver repositório');

    const base = findProject('game-time');
    if (!base) throw new Error('projeto de teste ausente');
    const com = await renderCase('game-time', {
      ...base,
      links: { repositorio: 'https://github.com/exemplo/gametime' },
    });
    const link = [...com.querySelectorAll('main header a')].find((a) =>
      a.textContent?.includes('Ver repositório'),
    );
    expect(link?.getAttribute('href')).toBe('https://github.com/exemplo/gametime');
  });

  it('o cabeçalho e a navegação do site estão na página, com o case atual marcado', async () => {
    const doc = await renderCase('erp-fretes');
    expect(doc.querySelectorAll('nav#menu a')).toHaveLength(6);
    expect(doc.querySelector('h1')?.textContent?.trim()).toBe('ERP de fretes');
    expect(doc.title).toBe('Case: ERP de fretes | DevDinei');
  });

  it('não usa componente de framework (sem ilhas do Astro)', async () => {
    for (const { slug } of PROJECTS) {
      const html = (await renderCase(slug)).documentElement.outerHTML;
      expect(html).not.toMatch(/astro-island|client:(load|idle|visible|only)/);
    }
  });
});
