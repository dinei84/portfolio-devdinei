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
  });

  it('não repete slugs', () => {
    const slugs = PROJECTS.map((project) => project.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('encontra um projeto pelo slug', () => {
    expect(findProject('game-time')?.name).toBe('Game Time');
    expect(findProject('nao-existe')).toBeUndefined();
  });
});
