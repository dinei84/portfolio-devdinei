// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import HomePage from '../../pages/index.astro';
import { PROJECTS } from '../../lib/projects';

/** Texto aprovado pelo Dinei (SPEC, RF1). Comparado caractere por caractere. */
const FRASE = 'Sistemas em produção para clientes reais, de Java a TypeScript, com IA no processo.';
const NOMES = ['DiPDV', 'Livraria Missional', 'App de audiobook', 'Game Time', 'ERP de fretes'];
const SLUGS = ['dipdv', 'livraria-missional', 'audiobook', 'game-time', 'erp-fretes'];

let html: string;
let doc: Document;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(HomePage, { request: new Request('http://localhost/') });
  doc = new JSDOM(html).window.document;
});

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();
const visibleText = (el: Element) => {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('.sr-only').forEach((node) => node.remove());
  return text(copy);
};
const cards = () => [...doc.querySelectorAll('#projetos ol > li')];

describe('home (RF1)', () => {
  it('h1 com o nome e a frase de posicionamento exata', () => {
    expect([...doc.querySelectorAll('h1')].map(text)).toEqual(['Dinei']);
    expect(doc.getElementById('hero-lead')?.textContent?.trim()).toBe(FRASE);
  });

  it('5 cards na ordem do CA-01, com tipo, status e stack dos dados', () => {
    expect(cards().map((card) => text(card.querySelector('h3')))).toEqual(NOMES);
    expect(cards().map((card) => card.id)).toEqual(SLUGS.map((slug) => `projeto-${slug}`));
    cards().forEach((card, i) => {
      const project = PROJECTS[i];
      expect(text(card.querySelector('[data-type]'))).toBe(project?.type);
      expect(card.querySelector('[data-status]')?.getAttribute('data-status')).toBe(
        project?.status,
      );
      expect([...card.querySelectorAll('ul[aria-label="Stack"] li')].map(text)).toEqual(
        project?.stack,
      );
    });
    expect(cards().map((card) => text(card.querySelector('[data-status]')))).toEqual([
      'Em produção',
      'Em produção',
      'Em construção',
      'Entregue',
      'Entregue',
    ]);
  });

  it('cada card tem "Ver case" e "Testar protótipo", com o projeto no nome acessível', () => {
    cards().forEach((card, i) => {
      const links = [...card.querySelectorAll('a')];
      expect(links.map(visibleText)).toEqual(['Ver case', 'Testar protótipo']);
      expect(links.map(text)).toEqual([
        `Ver case de ${NOMES[i]}`,
        `Testar protótipo de ${NOMES[i]}`,
      ]);
      expect(links.map((a) => a.getAttribute('href'))).toEqual([
        `/cases/${SLUGS[i]}/`,
        `/prototipos/${SLUGS[i]}/`,
      ]);
    });
  });

  it('índice leva aos 5 cards, com o status em texto', () => {
    const links = [...doc.querySelectorAll('nav[aria-label="Projetos nesta página"] a')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual(
      SLUGS.map((slug) => `#projeto-${slug}`),
    );
    // Um único trecho exposto por link: dividido em dois, o Chrome põe espaço antes da vírgula.
    const exposed = links.map((a) => [...a.querySelectorAll('span:not([aria-hidden])')].map(text));
    expect(exposed.flat()).toEqual([
      'DiPDV, em produção',
      'Livraria Missional, em produção',
      'App de audiobook, em construção',
      'Game Time, entregue',
      'ERP de fretes, entregue',
    ]);
    expect(links.map((a) => text(a.querySelector('[aria-hidden]:nth-of-type(3)')))).toEqual(NOMES);
  });

  it('o aviso do protótipo não aparece na home (SPEC 5.2) nem o rótulo antigo', () => {
    expect(html).not.toMatch(/você está em um protótipo|entre em contato|vislumbre/i);
  });

  it('marca "Início" como página atual e não usa ilhas de framework', () => {
    expect([...doc.querySelectorAll('[aria-current="page"]')].map(text)).toEqual(['Início']);
    expect(doc.documentElement.getAttribute('lang')).toBe('pt-BR');
    expect(html).not.toMatch(/astro-island|client:(load|idle|visible|only)/);
  });
});
