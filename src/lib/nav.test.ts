import { describe, expect, it } from 'vitest';
import { contactHref, mainNavLinks } from './nav';

describe('mainNavLinks', () => {
  it('Início + todos os cases na ordem do CA-01', () => {
    expect(mainNavLinks('/')).toEqual([
      { href: '/', label: 'Início' },
      { href: '/cases/dipdv/', label: 'DiPDV' },
      { href: '/cases/livraria-missional/', label: 'Livraria Missional' },
      { href: '/cases/gamefamily/', label: 'GameFamily' },
      { href: '/cases/audiobook/', label: 'App de audiobook' },
      { href: '/cases/game-time/', label: 'Game Time' },
      { href: '/cases/erp-fretes/', label: 'ERP de fretes' },
    ]);
  });

  it('respeita a base do site (GitHub Pages em subpasta)', () => {
    expect(mainNavLinks('/portfolio-devdinei')[1]?.href).toBe('/portfolio-devdinei/cases/dipdv/');
  });
});

describe('contactHref (SPEC §5.2)', () => {
  it('leva ao bloco de contato da home, com ou sem barra no caminho base', () => {
    expect(contactHref('/')).toBe('/#contato');
    expect(contactHref('/portfolio-devdinei')).toBe('/portfolio-devdinei/#contato');
    expect(contactHref('/portfolio-devdinei/')).toBe('/portfolio-devdinei/#contato');
  });
});
