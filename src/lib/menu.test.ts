import { beforeEach, describe, expect, it } from 'vitest';
import { setupMenu } from './menu';

let nav: HTMLElement;
let button: HTMLButtonElement;

beforeEach(() => {
  document.body.innerHTML = `
    <button id="menu-toggle" hidden aria-controls="menu" aria-expanded="false">Menu</button>
    <nav id="menu"><a href="/">Início</a></nav>`;
  nav = document.getElementById('menu') as HTMLElement;
  button = document.getElementById('menu-toggle') as HTMLButtonElement;
});

describe('setupMenu', () => {
  it('sem JS nada muda; com JS o menu recolhe e o botão aparece', () => {
    expect(nav.hasAttribute('data-js')).toBe(false);
    setupMenu(nav, button);
    expect(nav.hasAttribute('data-js')).toBe(true);
    expect(nav.hasAttribute('data-open')).toBe(false);
    expect(button.hidden).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('o botão abre e fecha e atualiza aria-expanded', () => {
    setupMenu(nav, button);
    button.click();
    expect(nav.hasAttribute('data-open')).toBe(true);
    expect(button.getAttribute('aria-expanded')).toBe('true');
    button.click();
    expect(nav.hasAttribute('data-open')).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('Esc fecha o menu e devolve o foco ao botão', () => {
    setupMenu(nav, button);
    button.click();
    nav.querySelector('a')?.focus();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(nav.hasAttribute('data-open')).toBe(false);
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });
});
