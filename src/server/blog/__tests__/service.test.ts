// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { CamposTexto } from '../../../lib/blog';
import { criarBlog, lerCampos } from '../service';

const doc = (texto: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text: texto }] }],
});
const COMPLETO: CamposTexto = {
  titulo: 'Olá, código!',
  resumo: 'Um resumo.',
  tema: 'Carreira',
  imagemUrl: '',
  imagemAlt: '',
  conteudo: doc('Primeira versão'),
};

let pg: PGlite;
let relogio: number;
let blog: ReturnType<typeof criarBlog>;

beforeAll(async () => {
  pg = new PGlite();
  await pg.exec(await readFile('db/migrations/002_textos.sql', 'utf8'));
});
beforeEach(async () => {
  await pg.exec('truncate textos');
  relogio = Date.parse('2026-12-31T12:00:00Z');
  blog = criarBlog(pg, () => new Date((relogio += 60_000)));
});

async function publicar(campos: Partial<CamposTexto> = {}) {
  const id = await blog.criar();
  const { versao = 0 } = (await blog.buscar(id)) ?? {};
  await blog.salvar(id, versao, { ...COMPLETO, ...campos });
  return { id, resultado: await blog.publicar(id) };
}

describe('rascunho e publicação', () => {
  it('rascunho incompleto é salvo, mas não aparece no site', async () => {
    const id = await blog.criar();
    expect(await blog.salvar(id, 1, { ...COMPLETO, resumo: '' })).toMatchObject({
      tipo: 'salvo',
      versao: 2,
      situacao: 'rascunho',
    });
    expect(await blog.publicados()).toEqual([]);
    expect(await blog.publicar(id)).toEqual({
      tipo: 'erros',
      erros: { resumo: expect.any(String) },
    });
  });

  it('mudança num texto no ar só aparece depois de publicar de novo; o endereço não muda', async () => {
    const { id, resultado } = await publicar();
    expect(resultado).toEqual({ tipo: 'publicado', slug: 'ola-codigo' });
    expect((await blog.buscar(id))?.situacao).toBe('no-ar');

    const salvo = await blog.salvar(id, 2, { ...COMPLETO, titulo: 'Outro título' });
    expect(salvo).toMatchObject({ situacao: 'alterado' });
    expect((await blog.ler('ola-codigo'))?.titulo).toBe('Olá, código!');

    expect(await blog.publicar(id)).toEqual({ tipo: 'publicado', slug: 'ola-codigo' });
    expect((await blog.ler('ola-codigo'))?.titulo).toBe('Outro título');
  });

  it('títulos iguais recebem endereços diferentes', async () => {
    await publicar();
    expect((await publicar()).resultado).toEqual({ tipo: 'publicado', slug: 'ola-codigo-2' });
  });

  it('tirar do ar esconde do site e mantém o rascunho; excluir apaga', async () => {
    const { id } = await publicar();
    await blog.tirarDoAr(id);
    expect(await blog.ler('ola-codigo')).toBeNull();
    expect((await blog.buscar(id))?.titulo).toBe(COMPLETO.titulo);
    await blog.excluir(id);
    expect(await blog.buscar(id)).toBeNull();
  });

  it('aba antiga não apaga o que outra salvou', async () => {
    const id = await blog.criar();
    await blog.salvar(id, 1, COMPLETO);
    expect(await blog.salvar(id, 1, { ...COMPLETO, titulo: 'velho' })).toEqual({
      tipo: 'conflito',
    });
    expect((await blog.buscar(id))?.titulo).toBe(COMPLETO.titulo);
  });

  it('imagem precisa de https e descrição; tema precisa existir', async () => {
    const http = await publicar({ imagemUrl: 'http://a.com/x.png', imagemAlt: 'x', tema: 'Outro' });
    expect(http.resultado).toMatchObject({
      erros: { imagemUrl: expect.stringContaining('https'), tema: expect.any(String) },
    });
    const semAlt = await publicar({ imagemUrl: 'https://a.com/x.png' });
    expect(semAlt.resultado).toMatchObject({ erros: { imagemAlt: expect.any(String) } });
  });

  it('lista do mais novo para o mais antigo, por tema, sem carregar o texto inteiro', async () => {
    await publicar({ titulo: 'A' });
    await publicar({ titulo: 'B', tema: 'Estudos' });
    expect((await blog.publicados()).map((t) => t.titulo)).toEqual(['B', 'A']);
    const [so] = await blog.publicados({ tema: 'Carreira' });
    expect(so).toMatchObject({ titulo: 'A', slug: 'a', minutos: 1 });
    expect(so).not.toHaveProperty('conteudo');
  });

  it('"Novo texto" repetido não acumula rascunhos em branco; id inválido não quebra', async () => {
    expect(await blog.criar()).toBe(await blog.criar());
    expect(await blog.buscar('1 or 1=1')).toBeNull();
    expect(await blog.salvar('x', 1, COMPLETO)).toEqual({ tipo: 'sumiu' });
  });
});

it('lerCampos recusa conteúdo que não é documento e corta campos longos', () => {
  const form = (conteudo: string) => {
    const f = new FormData();
    f.set('titulo', ` ${'t'.repeat(500)}`);
    f.set('conteudo', conteudo);
    return f;
  };
  expect(lerCampos(form('nada'))).toBeNull();
  expect(lerCampos(form('{"type":"x"}'))).toBeNull();
  expect(lerCampos(form('null'))).toBeNull();
  expect(lerCampos(form(JSON.stringify(doc('a'))))?.titulo.length).toBeLessThanOrEqual(120);
});
