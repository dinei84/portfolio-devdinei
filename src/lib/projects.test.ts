import { describe, expect, it } from 'vitest';
import { avisoDoPrototipo } from '../data/prototype-notices';
import { PROJECTS, findProject } from './projects';

describe('PROJECTS', () => {
  it('segue a ordem do CA-01', () => {
    expect(PROJECTS.map((project) => project.slug)).toEqual([
      'dipdv',
      'livraria-missional',
      'gamefamily',
      'audiobook',
      'game-time',
      'erp-fretes',
    ]);
    expect(PROJECTS.map((project) => project.ordem)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('não repete slugs', () => {
    const slugs = PROJECTS.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('encontra um projeto pelo slug', () => {
    expect(findProject('game-time')?.name).toBe('Game Time');
    expect(findProject('nao-existe')).toBeUndefined();
  });

  it('ERP de fretes usa a stack confirmada, sem Java', () => {
    expect(findProject('erp-fretes')?.stack.join(' ')).not.toMatch(/java|spring/i);
  });

  it('repositório: o mesmo do aviso nos públicos, nenhum nos privados (CA-11)', () => {
    for (const { slug, links } of PROJECTS) {
      expect(links.repositorio).toBe(avisoDoPrototipo(slug).url);
    }
  });
});
