import { defineProject } from '../../lib/project-schema';
import { DESAFIOS_EM_PREPARACAO, EM_PREPARACAO } from '../placeholder';

// Metadados do card: relatório de projetos. Textos do case: T-09.
export default defineProject({
  slug: 'game-time',
  name: 'Game Time',
  ordem: 4,
  type: 'Web app gamificado familiar',
  stack: ['Java', 'Spring Boot', 'JWT'],
  status: 'entregue',
  problema: [EM_PREPARACAO],
  comoFunciona: [EM_PREPARACAO],
  desafios: DESAFIOS_EM_PREPARACAO,
  statusTexto: 'Entregue.',
});
