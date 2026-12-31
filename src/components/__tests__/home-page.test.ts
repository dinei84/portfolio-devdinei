// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import HomePage from '../../pages/index.astro';
import { STACK, TRAJETORIA } from '../../data/sobre';
import { findProject } from '../../lib/projects';

/** Texto aprovado pelo Dinei (SPEC, RF1). Comparado caractere por caractere. */
const FRASE = 'Sistemas em produção para clientes reais, de Java a TypeScript, com IA no processo.';

let html: string;
let doc: Document;

beforeAll(async () => {
  const container = await AstroContainer.create();
  html = await container.renderToString(HomePage, { request: new Request('http://localhost/') });
  doc = new JSDOM(html).window.document;
});

const text = (el: Element | null | undefined) => el?.textContent?.replace(/\s+/g, ' ').trim();

describe('página principal, sobre o Dinei', () => {
  it('apresenta o Dinei no h1 e mantém a frase aprovada', () => {
    expect([...doc.querySelectorAll('h1')].map(text)).toEqual([
      'Sou o Dinei, desenvolvedor full stack.',
    ]);
    expect(text(doc.querySelector('[data-frase]'))).toBe(FRASE);
  });

  it('leva à página de projetos na abertura e no painel de atalho', () => {
    const atalhos = [...doc.querySelectorAll('main a[href="/projetos/"]')].map(text);
    expect(atalhos).toEqual(['Ver meus projetos', 'Abrir projetos']);
  });

  it('mostra toda a trajetória e toda a stack', () => {
    expect(doc.querySelectorAll('#trajetoria ol > li')).toHaveLength(TRAJETORIA.length);
    expect([...doc.querySelectorAll('#stack h3')].map(text)).toEqual(STACK.map((s) => s.area));
  });

  it('cada área e cada marco aponta para o case dos projetos citados', () => {
    const citados = [...TRAJETORIA, ...STACK].flatMap((item) => item.projetos ?? []);
    const links = [...doc.querySelectorAll('#trajetoria a, #stack a')].map((a) => [
      text(a),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual(citados.map((slug) => [findProject(slug)?.name, `/cases/${slug}/`]));
  });

  it('não há ilha de framework', () => {
    expect(html).not.toMatch(/astro-island|client:(load|idle|visible|only)/);
  });
});
