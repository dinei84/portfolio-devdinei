import audiobook from '../data/projects/audiobook';
import dipdv from '../data/projects/dipdv';
import erpFretes from '../data/projects/erp-fretes';
import gamefamily from '../data/projects/gamefamily';
import gameTime from '../data/projects/game-time';
import livrariaMissional from '../data/projects/livraria-missional';
import { parseProjects, type Project } from './project-schema';

export type { Project, ProjectStatus } from './project-schema';

/**
 * Os projetos do portfólio, validados pelo esquema e na ordem do CA-01.
 * Dado inválido ou seção faltando derruba o build.
 */
export const PROJECTS: readonly Project[] = parseProjects([
  dipdv,
  livrariaMissional,
  gamefamily,
  audiobook,
  gameTime,
  erpFretes,
]);

export type ProjectSlug = Project['slug'];

export function findProject(slug: string): Project | undefined {
  return PROJECTS.find((project) => project.slug === slug);
}
