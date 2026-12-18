import { defineProject } from '../../lib/project-schema';
import { DESAFIOS_EM_PREPARACAO, EM_PREPARACAO } from '../placeholder';

// Metadados do card: relatório de projetos. Textos do case: T-08.
// Não é produto pronto (RF6): o status do relatório é "em construção".
export default defineProject({
  slug: 'audiobook',
  name: 'App de audiobook',
  ordem: 3,
  type: 'App pessoal com IA',
  stack: ['Python', 'PyMuPDF', 'Kokoro TTS'],
  status: 'construcao',
  problema: [EM_PREPARACAO],
  comoFunciona: [EM_PREPARACAO],
  desafios: DESAFIOS_EM_PREPARACAO,
  statusTexto: 'Governança concluída, estrutura inicial em construção.',
});
