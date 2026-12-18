import { describe, expect, it } from 'vitest';
import { isCurrentPage, mainNavLinks } from './nav';

describe('mainNavLinks', () => {
  it('Início + 5 cases na ordem do CA-01', () => {
    expect(mainNavLinks('/')).toEqual([
      { href: '/', label: 'Início' },
      { href: '/cases/dipdv/', label: 'DiPDV' },
      { href: '/cases/livraria-missional/', label: 'Livraria Missional' },
      { href: '/cases/audiobook/', label: 'App de audiobook' },
      { href: '/cases/game-time/', label: 'Game Time' },
      { href: '/cases/erp-fretes/', label: 'ERP de fretes' },
    ]);
  });

  it('respeita a base do site (GitHub Pages em subpasta)', () => {
    expect(mainNavLinks('/portfolio-devdinei')[1]?.href).toBe('/portfolio-devdinei/cases/dipdv/');
  });
});

describe('isCurrentPage', () => {
  it('ignora a barra final', () => {
    expect(isCurrentPage('/cases/dipdv/', '/cases/dipdv')).toBe(true);
    expect(isCurrentPage('/', '/cases/dipdv/')).toBe(false);
  });
});
