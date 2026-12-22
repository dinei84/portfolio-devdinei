// @vitest-environment node
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { JSDOM } from 'jsdom';
import { beforeAll, describe, expect, it } from 'vitest';
import Button from '../Button.astro';
import Chips from '../Chips.astro';
import SiteFooter from '../SiteFooter.astro';
import SiteHeader from '../SiteHeader.astro';
import StatusBadge from '../StatusBadge.astro';
import { contactHref } from '../../lib/nav';
import Layout from '../../layouts/Layout.astro';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

function parse(html: string): Document {
  return new JSDOM(html).window.document;
}

describe('SiteHeader (RF4)', () => {
  it('tem link para a home e para os 5 cases, na ordem do CA-01', async () => {
    const doc = parse(await container.renderToString(SiteHeader, { props: { currentPath: '/' } }));
    const links = [...doc.querySelectorAll('nav#menu a')].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Início', '/'],
      ['DiPDV', '/cases/dipdv/'],
      ['Livraria Missional', '/cases/livraria-missional/'],
      ['App de audiobook', '/cases/audiobook/'],
      ['Game Time', '/cases/game-time/'],
      ['ERP de fretes', '/cases/erp-fretes/'],
    ]);
    expect(doc.querySelector('nav#menu')?.getAttribute('aria-label')).toBe('Principal');
  });

  it('marca só o case atual com aria-current="page"', async () => {
    const doc = parse(
      await container.renderToString(SiteHeader, { props: { currentPath: '/cases/game-time' } }),
    );
    const current = [...doc.querySelectorAll('[aria-current="page"]')];
    expect(current.map((a) => a.textContent?.trim())).toEqual(['Game Time']);
  });

  it('pular para o conteúdo vem primeiro e os botões são acessíveis', async () => {
    const doc = parse(await container.renderToString(SiteHeader, { props: { currentPath: '/' } }));
    const first = doc.querySelector('a, button');
    expect(first?.textContent?.trim()).toBe('Pular para o conteúdo');
    expect(first?.getAttribute('href')).toBe('#conteudo');

    const menu = doc.getElementById('menu-toggle');
    expect(menu?.tagName).toBe('BUTTON');
    expect(menu?.getAttribute('aria-controls')).toBe('menu');
    expect(menu?.getAttribute('aria-expanded')).toBe('false');
    expect(menu?.hasAttribute('hidden')).toBe(true); // só aparece com JS

    const theme = doc.getElementById('theme-toggle');
    expect(theme?.getAttribute('aria-label')).toBe('Alternar entre tema claro e escuro');
    expect(theme?.getAttribute('type')).toBe('button');
  });

  it('o botão Menu vem antes da lista no HTML (Tab entra no menu aberto)', async () => {
    const html = await container.renderToString(SiteHeader, { props: { currentPath: '/' } });
    expect(html.indexOf('id="menu-toggle"')).toBeLessThan(html.indexOf('id="menu"'));
  });
});

describe('SiteFooter', () => {
  it('lista os 5 cases, Início e Voltar ao topo', async () => {
    const html = await container.renderToString(SiteFooter);
    const doc = parse(html);
    expect(doc.querySelectorAll('nav[aria-labelledby="rodape-cases"] a')).toHaveLength(5);
    expect(doc.querySelector('a[href="#topo"]')?.textContent).toBe('Voltar ao topo');
    expect(html).toContain('Protótipos experimentais, dados fictícios.');
  });

  it('contato: só o telefone e o Instagram aprovados pelo Dinei (RF5, CA-11)', async () => {
    const doc = parse(await container.renderToString(SiteFooter));
    const block = doc.getElementById('contato');
    const links = [...(block?.querySelectorAll('a') ?? [])].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Telefone: (47) 9 9952-7711', 'tel:+5547999527711'],
      ['Instagram: @devdinei', 'https://instagram.com/devdinei'],
    ]);
    // Nada além do título e dos dois links.
    expect(block?.textContent?.replace(/\s/g, '')).toBe(
      'ContatoTelefone:(47)99952-7711Instagram:@devdinei',
    );
  });

  it('contato: bloco com nome, no destino do link "entre em contato"', async () => {
    const doc = parse(await container.renderToString(SiteFooter));
    const block = doc.querySelector(new URL(contactHref('/'), 'http://localhost').hash);
    expect(block?.tagName).toBe('SECTION');
    const title = doc.getElementById(block?.getAttribute('aria-labelledby') ?? '');
    expect(title?.tagName).toBe('H2');
    expect(title?.textContent?.trim()).toBe('Contato');
  });
});

describe('Layout', () => {
  it('pt-BR, escuro por padrão, script de tema antes do CSS e meta theme-color', async () => {
    const html = await container.renderToString(Layout, {
      props: { title: 'Teste' },
      request: new Request('http://localhost/cases/dipdv/'),
    });
    const doc = parse(html);
    expect(doc.documentElement.getAttribute('lang')).toBe('pt-BR');
    expect(doc.documentElement.classList.contains('dark')).toBe(true);
    expect(doc.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe('#0b0d10');
    expect(doc.querySelector('head script')?.textContent).toContain('prefers-color-scheme: light');
    expect(doc.querySelector('main#conteudo')).not.toBeNull();
    expect(doc.title).toBe('Teste | DevDinei');
  });
});

describe('Button', () => {
  it('vira <a> com href e <button type="button"> sem href', async () => {
    const link = parse(
      await container.renderToString(Button, {
        props: { href: '/prototipos/dipdv/', variant: 'primary' },
        slots: { default: 'Testar protótipo' },
      }),
    ).querySelector('a');
    expect(link?.getAttribute('href')).toBe('/prototipos/dipdv/');
    expect(link?.className).toContain('bg-accent');

    const button = parse(
      await container.renderToString(Button, {
        slots: { default: 'Reiniciar' },
        props: { size: 'sm' },
      }),
    ).querySelector('button');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.className).toContain('min-h-10');
  });
});

describe('StatusBadge e Chips', () => {
  it('status sempre com texto, não só cor', async () => {
    const html = await container.renderToString(StatusBadge, { props: { status: 'construcao' } });
    expect(parse(html).body.textContent?.trim()).toBe('Em construção');
  });

  it('chips em lista', async () => {
    const doc = parse(
      await container.renderToString(Chips, { props: { items: ['TypeScript', 'Node.js'] } }),
    );
    expect([...doc.querySelectorAll('li')].map((li) => li.textContent?.trim())).toEqual([
      'TypeScript',
      'Node.js',
    ]);
  });
});
