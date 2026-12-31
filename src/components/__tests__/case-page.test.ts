// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import { AVISOS_PROTOTIPO } from '../../data/prototype-notices';
import CasePage from '../../pages/cases/[slug].astro';
import { PROJECTS } from '../../lib/projects';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe.each(PROJECTS.map((project) => [project.slug, project] as const))(
  'case %s (RF2)',
  (slug, project) => {
    let html: string;
    let doc: Document;

    beforeAll(async () => {
      html = await container.renderToString(CasePage, { params: { slug }, props: { project } });
      doc = new JSDOM(html).window.document;
    });

    it('tem o cabeçalho e as seções, na ordem, sem ilha de framework', () => {
      expect([...doc.querySelectorAll('h1')].map(text)).toEqual([project.name]);
      expect([...doc.querySelectorAll('main section')].map((section) => section.id)).toEqual([
        'problema',
        'como-funciona',
        'decisao-tecnica',
        'status',
      ]);
      expect([...doc.querySelectorAll('ul[aria-label="Stack"] li')].map(text)).toEqual(
        project.stack,
      );
      expect(html).not.toMatch(/astro-island|client:(load|idle|visible|only)/);
    });

    it('não tem texto provisório', () => {
      expect(html).not.toMatch(/em preparação|Passo 1/i);
    });

    it('leva ao protótipo; repositório só nos projetos públicos (CA-11)', () => {
      const links = [...doc.querySelectorAll('main a[href*="/prototipos/"]')];
      expect(links.map(text)).toEqual(Array(2).fill(`Testar protótipo de ${project.name}`));
      const repo = [...doc.querySelectorAll('main a[href*="github.com"]')];
      expect(repo.map((a) => a.getAttribute('href'))).toEqual(
        [AVISOS_PROTOTIPO[slug as keyof typeof AVISOS_PROTOTIPO].url].filter(Boolean),
      );
    });
  },
);
