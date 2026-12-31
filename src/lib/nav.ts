import { PROJECTS } from './projects';

export interface NavLink {
  href: string;
  label: string;
}

/** Base do site sempre com barra no fim ("/" ou "/portfolio-devdinei/"). */
export function withTrailingSlash(path: string): string {
  return path.endsWith('/') ? path : `${path}/`;
}

/** Bloco de contato da home (`id="contato"`, T-16), a partir de qualquer página. */
export function contactHref(base: string): string {
  return `${withTrailingSlash(base)}#contato`;
}

/** Página com todos os projetos. */
export function projectsHref(base: string): string {
  return `${withTrailingSlash(base)}projetos/`;
}

/** Início + os cases, na ordem do CA-01 (RF4). */
export function mainNavLinks(base: string): NavLink[] {
  const root = withTrailingSlash(base);
  return [
    { href: root, label: 'Início' },
    ...PROJECTS.map((project) => ({
      href: `${root}cases/${project.slug}/`,
      label: project.name,
    })),
  ];
}
