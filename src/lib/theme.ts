/**
 * Tema claro/escuro.
 * Ordem: escolha salva do visitante → preferência do sistema → escuro.
 * Só o tema usa localStorage; protótipos não usam (regra da T-04).
 */
export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'theme';

/** Cor da barra do navegador (`<meta name="theme-color">`), igual ao token `bg`. */
export const THEME_COLORS: Record<Theme, string> = {
  dark: '#0b0d10',
  light: '#fafaf9',
};

export function isTheme(value: unknown): value is Theme {
  return value === 'light' || value === 'dark';
}

/** Sem escolha salva e sem preferência informada pelo sistema, o tema é escuro. */
export function resolveTheme(saved: unknown, systemPrefersLight: boolean): Theme {
  if (isTheme(saved)) return saved;
  return systemPrefersLight ? 'light' : 'dark';
}

/** Aplica o tema no `<html>` e na meta theme-color. */
export function applyTheme(theme: Theme, doc: Document = document): void {
  doc.documentElement.classList.toggle('dark', theme === 'dark');
  doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme]);
}

export function readSavedTheme(storage: Pick<Storage, 'getItem'> | undefined): Theme | null {
  try {
    const value = storage?.getItem(THEME_STORAGE_KEY);
    return isTheme(value) ? value : null;
  } catch {
    return null; // armazenamento bloqueado: segue o sistema
  }
}

export function saveTheme(theme: Theme, storage: Pick<Storage, 'setItem'> | undefined): void {
  try {
    storage?.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // armazenamento bloqueado: a troca vale só nesta página
  }
}

/**
 * Script inline do `<head>`: roda antes da primeira pintura, para a página
 * não piscar no tema errado. Mesma regra de `resolveTheme`, sem módulos.
 */
export const THEME_INIT_SCRIPT = `(function () {
  var d = document.documentElement;
  var t = null;
  try { t = localStorage.getItem(${JSON.stringify(THEME_STORAGE_KEY)}); } catch (e) {}
  if (t !== 'light' && t !== 'dark') {
    t = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }
  d.classList.toggle('dark', t === 'dark');
  var m = document.querySelector('meta[name="theme-color"]');
  if (m) m.setAttribute('content', t === 'dark' ? ${JSON.stringify(THEME_COLORS.dark)} : ${JSON.stringify(THEME_COLORS.light)});
})();`;

/** `window.localStorage` pode lançar erro (cookies bloqueados); devolve undefined nesse caso. */
export function safeLocalStorage(win: Window = window): Storage | undefined {
  try {
    return win.localStorage;
  } catch {
    return undefined;
  }
}

/** Liga o botão de tema: alterna, aplica e guarda a escolha. */
export function setupThemeToggle(button: HTMLElement, doc: Document = document): void {
  button.hidden = false; // sem JS o botão não funcionaria, então só aparece com JS
  button.addEventListener('click', () => {
    const next: Theme = doc.documentElement.classList.contains('dark') ? 'light' : 'dark';
    applyTheme(next, doc);
    saveTheme(next, safeLocalStorage(doc.defaultView ?? window));
  });
}
