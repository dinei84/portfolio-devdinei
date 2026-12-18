/**
 * Lista provisória dos projetos da v1, na ordem do CA-01.
 * Os dados completos de cada case entram na T-05.
 */
export const PROJECTS = [
  { slug: 'dipdv', name: 'DiPDV' },
  { slug: 'livraria-missional', name: 'Livraria Missional' },
  { slug: 'audiobook', name: 'App de audiobook' },
  { slug: 'game-time', name: 'Game Time' },
  { slug: 'erp-fretes', name: 'ERP de fretes' },
] as const;

export type Project = (typeof PROJECTS)[number];
export type ProjectSlug = Project['slug'];

export function findProject(slug: string): Project | undefined {
  return PROJECTS.find((project) => project.slug === slug);
}
