import type { ProjectStatus } from './project-schema';

/** Texto visível de cada status. Fonte única: selo do card, do case e índice da home. */
export const STATUS_LABELS: Record<ProjectStatus, string> = {
  producao: 'Em produção',
  entregue: 'Entregue',
  construcao: 'Em construção',
};

/** Cor do ponto. É só reforço: o status sempre vai também em texto. */
export const STATUS_DOTS: Record<ProjectStatus, string> = {
  producao: 'bg-accent',
  entregue: 'bg-success',
  construcao: 'bg-warning',
};
