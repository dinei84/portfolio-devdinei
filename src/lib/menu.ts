/**
 * Menu do cabeçalho abaixo de 1024 px.
 * Sem JS a lista fica aberta (HTML normal). Com JS, a `<nav>` ganha `data-js`,
 * o painel recolhe e o botão "Menu" passa a abrir e fechar (`data-open`).
 */
export function setupMenu(nav: HTMLElement, button: HTMLElement, doc: Document = document): void {
  nav.setAttribute('data-js', '');
  button.hidden = false;
  button.setAttribute('aria-expanded', 'false');

  const setOpen = (open: boolean) => {
    nav.toggleAttribute('data-open', open);
    button.setAttribute('aria-expanded', String(open));
  };

  button.addEventListener('click', () => setOpen(!nav.hasAttribute('data-open')));

  // Esc fecha o menu aberto e devolve o foco ao botão.
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && nav.hasAttribute('data-open')) {
      setOpen(false);
      button.focus();
    }
  });
}
