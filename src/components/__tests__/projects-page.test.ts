// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import ProjectsPage from '../../pages/projetos.astro';
import { PROJECTS } from '../../lib/projects';
import { STATUS_LABELS } from '../../lib/status';

let html: string;
let doc: Document;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(ProjectsPage, {
    request: new Request('http://localhost/projetos/'),
  });
  doc = new JSDOM(html).window.document;
});

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
const cards = () => [...doc.querySelectorAll('#projetos ol > li')];

describe('lista de projetos (RF1)', () => {
  it('h1 é o nome da página', () => {
    expect([...doc.querySelectorAll('h1')].map(text)).toEqual(['Projetos']);
  });

  it('um painel por projeto, na ordem, com os dados do projeto e a tela', () => {
    expect(cards().map((card) => card.id)).toEqual(PROJECTS.map(({ slug }) => `projeto-${slug}`));
    cards().forEach((card, i) => {
      const project = PROJECTS[i];
      if (!project) throw new Error('painel sem projeto');
      expect(text(card.querySelector('h3'))).toBe(project.name);
      expect(text(card.querySelector('[data-type]'))).toBe(project.type);
      expect(text(card.querySelector('[data-status]'))).toBe(STATUS_LABELS[project.status]);
      expect(card.textContent).toContain(project.resumo);
      expect(card.textContent).toContain(project.stack.join(', '));
      expect(card.querySelectorAll('img')).toHaveLength(1);
    });
  });

  it('cada painel tem "Testar protótipo" e "Ver case", com o projeto no nome acessível', () => {
    cards().forEach((card, i) => {
      const { slug, name } = PROJECTS[i] ?? {};
      const links = [...card.querySelectorAll('a')].map((a) => [text(a), a.getAttribute('href')]);
      expect(links).toEqual([
        [`Testar protótipo de ${name}`, `/prototipos/${slug}/`],
        [`Ver case de ${name}`, `/cases/${slug}/`],
      ]);
    });
  });

  it('o aviso do protótipo não aparece na lista (SPEC 5.2) e não há ilha de framework', () => {
    expect(html).not.toMatch(/você está em um protótipo|vislumbre/i);
    expect(html).not.toMatch(/astro-island|client:(load|idle|visible|only)/);
  });
});
