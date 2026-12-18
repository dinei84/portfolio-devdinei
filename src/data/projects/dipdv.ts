import { defineProject } from '../../lib/project-schema';
import { DESAFIOS_EM_PREPARACAO, EM_PREPARACAO } from '../placeholder';

// Metadados do card: relatório de projetos. Textos do case: T-06.
export default defineProject({
  slug: 'dipdv',
  name: 'DiPDV',
  ordem: 1,
  type: 'SaaS B2B multi-tenant (PDV)',
  stack: ['Java', 'Spring Boot', 'PostgreSQL', 'Next.js'],
  status: 'producao',
  problema: [EM_PREPARACAO],
  comoFunciona: [EM_PREPARACAO],
  desafios: DESAFIOS_EM_PREPARACAO,
  statusTexto: 'Em produção.',
});
