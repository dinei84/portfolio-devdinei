import { describe, expect, it } from 'vitest';
import { parseProjects, type ProjectInput } from './project-schema';

const valido: ProjectInput = {
  slug: 'exemplo',
  name: 'Exemplo',
  ordem: 1,
  type: 'Tipo',
  resumo: 'Resumo do projeto.',
  roteiro: ['Um', 'Dois', 'Três'],
  stack: ['A'],
  status: 'entregue',
  problema: ['Problema.'],
  comoFunciona: ['Funciona assim.'],
  desafios: [
    { titulo: 'Um', descricao: 'Primeiro.' },
    { titulo: 'Dois', descricao: 'Segundo.' },
  ],
  statusTexto: 'Entregue.',
};

function semCampo(campo: keyof ProjectInput): unknown {
  return Object.fromEntries(Object.entries(valido).filter(([chave]) => chave !== campo));
}

describe('parseProjects (build falha sem as seções obrigatórias)', () => {
  it('aceita um projeto completo e preenche links vazios', () => {
    const [projeto] = parseProjects([valido]);
    expect(projeto?.links).toEqual({});
  });

  it.each(['problema', 'comoFunciona', 'desafios', 'stack', 'status', 'statusTexto'] as const)(
    'rejeita projeto sem %s',
    (campo) => {
      expect(() => parseProjects([semCampo(campo)])).toThrow(new RegExp(`${campo}`));
    },
  );

  it('rejeita seção com texto vazio ou só espaços', () => {
    expect(() => parseProjects([{ ...valido, problema: ['   '] }])).toThrow(/problema/);
    expect(() => parseProjects([{ ...valido, comoFunciona: [] }])).toThrow(/comoFunciona/);
    expect(() => parseProjects([{ ...valido, statusTexto: '' }])).toThrow(/statusTexto/);
  });

  it('exige de 2 a 3 desafios', () => {
    const [um, dois] = valido.desafios;
    const tres = [...valido.desafios, { titulo: 'Três', descricao: 'Terceiro.' }];
    const quatro = [...tres, { titulo: 'Quatro', descricao: 'Quarto.' }];
    expect(() => parseProjects([{ ...valido, desafios: [um] }])).toThrow(/desafios/);
    expect(() => parseProjects([{ ...valido, desafios: quatro }])).toThrow(/desafios/);
    expect(() => parseProjects([{ ...valido, desafios: [um, dois] }])).not.toThrow();
    expect(() => parseProjects([{ ...valido, desafios: tres }])).not.toThrow();
  });

  it('rejeita desafio sem título ou descrição', () => {
    const desafios = [{ titulo: 'Um', descricao: '' }, valido.desafios[1]];
    expect(() => parseProjects([{ ...valido, desafios }])).toThrow(/desafios\.0\.descricao/);
  });

  it('rejeita status fora da lista', () => {
    expect(() => parseProjects([{ ...valido, status: 'pronto' }])).toThrow(/status/);
  });

  it('nomeia o projeto com problema na mensagem', () => {
    expect(() => parseProjects([{ ...valido, slug: 'meu-case', stack: [] }])).toThrow(/"meu-case"/);
  });

  it('só aceita link público https', () => {
    expect(() =>
      parseProjects([{ ...valido, links: { repositorio: 'http://github.com/x/y' } }]),
    ).toThrow(/links/);
    const [projeto] = parseProjects([
      { ...valido, links: { repositorio: 'https://github.com/x/y' } },
    ]);
    expect(projeto?.links.repositorio).toBe('https://github.com/x/y');
  });

  it('rejeita slug ou ordem repetidos e ordena por ordem', () => {
    expect(() => parseProjects([valido, { ...valido, ordem: 2 }])).toThrow(/slug/);
    expect(() => parseProjects([valido, { ...valido, slug: 'outro' }])).toThrow(/ordem/);
    const ordenados = parseProjects([
      { ...valido, slug: 'b', ordem: 2 },
      { ...valido, slug: 'a', ordem: 1 },
    ]);
    expect(ordenados.map((projeto) => projeto.slug)).toEqual(['a', 'b']);
  });
});
