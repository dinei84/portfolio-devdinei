import { describe, expect, it } from 'vitest';
import { PROJECTS, findProject } from './projects';

describe('PROJECTS', () => {
  it('segue a ordem do CA-01', () => {
    expect(PROJECTS.map((project) => project.slug)).toEqual([
      'dipdv',
      'livraria-missional',
      'audiobook',
      'game-time',
      'erp-fretes',
    ]);
    expect(PROJECTS.map((project) => project.ordem)).toEqual([1, 2, 3, 4, 5]);
  });

  it('não repete slugs', () => {
    const slugs = PROJECTS.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('encontra um projeto pelo slug', () => {
    expect(findProject('game-time')?.name).toBe('Game Time');
    expect(findProject('nao-existe')).toBeUndefined();
  });

  it('traz os metadados do card com os valores do relatório', () => {
    expect(
      PROJECTS.map(({ name, type, stack, status }) => ({ name, type, stack, status })),
    ).toEqual([
      {
        name: 'DiPDV',
        type: 'SaaS B2B multi-tenant (PDV)',
        stack: ['Java', 'Spring Boot', 'PostgreSQL', 'Next.js'],
        status: 'producao',
      },
      {
        name: 'Livraria Missional',
        type: 'Sistema de consignação para editora',
        stack: ['Node.js', 'TypeScript', 'Prisma', 'Next.js'],
        status: 'producao',
      },
      {
        name: 'App de audiobook',
        type: 'App pessoal com IA',
        stack: ['Python', 'PyMuPDF', 'Kokoro TTS'],
        status: 'construcao',
      },
      {
        name: 'Game Time',
        type: 'Web app gamificado familiar',
        stack: ['Java', 'Spring Boot', 'JWT'],
        status: 'entregue',
      },
      {
        name: 'ERP de fretes',
        type: 'Sistema para transportadora',
        stack: ['Node.js', 'Express', 'Firebase'],
        status: 'entregue',
      },
    ]);
  });

  it('ERP de fretes usa a stack confirmada, sem Java', () => {
    expect(findProject('erp-fretes')?.stack.join(' ')).not.toMatch(/java|spring/i);
  });

  it('o app de audiobook não aparece como produto pronto (RF6)', () => {
    const audiobook = findProject('audiobook');
    expect(audiobook?.status).toBe('construcao');
    expect(audiobook?.statusTexto).toBe('Governança concluída, estrutura inicial em construção.');
  });

  it('links públicos ficam vazios até a T-17', () => {
    for (const project of PROJECTS) expect(project.links).toEqual({});
  });
});
