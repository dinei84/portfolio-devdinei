import { defineProject } from '../../lib/project-schema';
import { DESAFIOS_EM_PREPARACAO, EM_PREPARACAO } from '../placeholder';

// Metadados do card: relatório de projetos. Textos do case: T-07.
export default defineProject({
  slug: 'livraria-missional',
  name: 'Livraria Missional',
  ordem: 2,
  type: 'Sistema de consignação para editora',
  stack: ['Node.js', 'TypeScript', 'Prisma', 'Next.js'],
  status: 'producao',
  problema: [EM_PREPARACAO],
  comoFunciona: [EM_PREPARACAO],
  desafios: DESAFIOS_EM_PREPARACAO,
  statusTexto: 'Em produção, com um cliente ativo.',
});
