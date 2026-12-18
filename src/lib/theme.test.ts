import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_COLORS,
  THEME_INIT_SCRIPT,
  applyTheme,
  readSavedTheme,
  resolveTheme,
  setupThemeToggle,
} from './theme';

function mockSystem(prefersLight: boolean | null) {
  // null = navegador sem matchMedia (sem informação do sistema)
  if (prefersLight === null) {
    vi.stubGlobal('matchMedia', undefined);
    return;
  }
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query === '(prefers-color-scheme: light)' ? prefersLight : false,
    })),
  );
}

function runInitScript() {
  new Function(THEME_INIT_SCRIPT)();
}

beforeEach(() => {
  document.head.innerHTML = `<meta name="theme-color" content="${THEME_COLORS.dark}">`;
  document.documentElement.className = '';
  localStorage.clear();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('resolveTheme', () => {
  it('usa a escolha salva antes do sistema', () => {
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('dark', true)).toBe('dark');
  });

  it('sem escolha salva, segue o sistema; sem informação, escuro', () => {
    expect(resolveTheme(null, true)).toBe('light');
    expect(resolveTheme(null, false)).toBe('dark');
    expect(resolveTheme('valor-invalido', false)).toBe('dark');
  });
});

describe('script inline do <head>', () => {
  it('primeiro acesso com sistema claro: tema claro', () => {
    mockSystem(true);
    runInitScript();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLORS.light,
    );
  });

  it('primeiro acesso com sistema escuro: tema escuro', () => {
    mockSystem(false);
    runInitScript();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('sem informação do sistema: escuro', () => {
    mockSystem(null);
    runInitScript();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLORS.dark,
    );
  });

  it('escolha salva vence o sistema', () => {
    mockSystem(true);
    localStorage.setItem('theme', 'dark');
    runInitScript();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('armazenamento bloqueado não quebra a página', () => {
    mockSystem(true);
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('bloqueado');
    });
    expect(runInitScript).not.toThrow();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    vi.restoreAllMocks();
  });
});

describe('botão de tema', () => {
  it('aparece com JS, alterna o tema e guarda a escolha', () => {
    applyTheme('dark');
    const button = document.createElement('button');
    button.hidden = true;
    document.body.append(button);

    setupThemeToggle(button);
    expect(button.hidden).toBe(false);

    button.click();
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(readSavedTheme(localStorage)).toBe('light');
    expect(document.querySelector('meta[name="theme-color"]')?.getAttribute('content')).toBe(
      THEME_COLORS.light,
    );

    button.click();
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(readSavedTheme(localStorage)).toBe('dark');
    button.remove();
  });
});
