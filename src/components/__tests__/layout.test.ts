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
import { PROJECTS } from '../../lib/projects';
import Layout from '../../layouts/Layout.astro';

let container: AstroContainer;

beforeAll(async () => {
  container = await AstroContainer.create();
});

function parse(html: string): Document {
  return new JSDOM(html).window.document;
}

describe('SiteHeader (RF4)', () => {
  it('leva aos projetos e ao contato; pular para o conteúdo vem primeiro', async () => {
    const doc = parse(await container.renderToString(SiteHeader));
    const links = [...doc.querySelectorAll('nav[aria-label="Principal"] a')].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['Sobre', '/'],
      ['Projetos', '/projetos/'],
      ['Blog', '/blog/'],
      ['Contato', '#contato'],
    ]);
    expect(doc.querySelector('a, button')?.getAttribute('href')).toBe('#conteudo');
    const perfil = doc.querySelector('a[aria-label="Entrar na conta"]');
    expect(perfil?.getAttribute('href')).toBe('/admin/');
    const theme = doc.getElementById('theme-toggle');
    expect(theme?.getAttribute('aria-label')).toBe('Alternar entre tema claro e escuro');
    expect(theme?.getAttribute('type')).toBe('button');
  });
});

describe('SiteFooter', () => {
  it('lista todos os cases, na ordem da home', async () => {
    const doc = parse(await container.renderToString(SiteFooter));
    const cases = [...doc.querySelectorAll('nav[aria-label="Cases"] a')];
    expect(cases.map((a) => a.getAttribute('href'))).toEqual(
      PROJECTS.map(({ slug }) => `/cases/${slug}/`),
    );
  });

  it('contato: só o telefone, o Instagram e o LinkedIn aprovados pelo Dinei (RF5, CA-11)', async () => {
    const doc = parse(await container.renderToString(SiteFooter));
    const block = doc.querySelector(new URL(contactHref('/'), 'http://localhost').hash);
    const links = [...(block?.querySelectorAll('a') ?? [])].map((a) => [
      a.textContent?.trim(),
      a.getAttribute('href'),
    ]);
    expect(links).toEqual([
      ['(47) 9 9952-7711', 'tel:+5547999527711'],
      ['@devdinei', 'https://instagram.com/devdinei'],
      ['Perfil no LinkedIn', 'https://www.linkedin.com/in/dinei-pita-6533b969'],
    ]);
    const title = doc.getElementById(block?.getAttribute('aria-labelledby') ?? '');
    expect(title?.tagName).toBe('H2');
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
    expect(link?.className).toContain('bg-text');

    const button = parse(
      await container.renderToString(Button, {
        slots: { default: 'Reiniciar' },
        props: { size: 'sm' },
      }),
    ).querySelector('button');
    expect(button?.getAttribute('type')).toBe('button');
    expect(button?.className).toContain('min-h-10');

    const enviar = await container.renderToString(Button, { props: { type: 'submit' } });
    expect(enviar.match(/type="[^"]*"/g)).toEqual(['type="submit"']);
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
