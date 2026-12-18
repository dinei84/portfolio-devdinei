import { defineProject } from '../../lib/project-schema';
import { DESAFIOS_EM_PREPARACAO, EM_PREPARACAO } from '../placeholder';

// Metadados do card: relatório de projetos. Textos do case: T-10.
// Stack confirmada pelo Dinei (repositório SistemaERPClientes), não a Java/Spring do relatório.
export default defineProject({
  slug: 'erp-fretes',
  name: 'ERP de fretes',
  ordem: 5,
  type: 'Sistema para transportadora',
  stack: ['Node.js', 'Express', 'Firebase'],
  status: 'entregue',
  problema: [EM_PREPARACAO],
  comoFunciona: [EM_PREPARACAO],
  desafios: DESAFIOS_EM_PREPARACAO,
  statusTexto: 'Entregue.',
});
