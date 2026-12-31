// @vitest-environment node
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { criarBlog } from '../../blog/service';
import { ErroPesquisa, type Pesquisar, type Sugestao } from '../agente';
import { BUSCAS_POR_DIA, criarIdeias, lerAssuntos, MAX_ASSUNTOS } from '../service';

const artigo = (n: number): Sugestao => ({
  url: `https://a.dev/${n}`,
  titulo: `Artigo ${n}`,
  site: 'a.dev',
  dataSite: null,
  assunto: 'Postgres',
  resumo: 'R',
  motivo: 'M',
});

let pg: PGlite;
let relogio: number;
const pesquisar = vi.fn<Pesquisar>();
let ideias: ReturnType<typeof criarIdeias>;

beforeAll(async () => {
  pg = new PGlite();
  for (const nome of ['002_textos', '003_ideias'])
    await pg.exec(await readFile(`db/migrations/${nome}.sql`, 'utf8'));
});
beforeEach(async () => {
  await pg.exec('truncate textos, buscas, sugestoes');
  relogio = Date.parse('2026-12-31T12:00:00Z');
  pesquisar.mockReset().mockResolvedValue({ sugestoes: [artigo(1), artigo(2)], custoUsd: 0.25 });
  ideias = criarIdeias(pg, pesquisar, () => new Date((relogio += 1000)));
  await ideias.salvarAssuntos(['Postgres']);
});

async function buscar() {
  const { tipo, fim } = await ideias.iniciar();
  await fim;
  return tipo;
}

describe('assuntos', () => {
  it('lê um por linha, sem vazios nem repetidos, com teto', () => {
    expect(lerAssuntos(' a  b \r\n\n a b\nc')).toEqual(['a b', 'c']);
    const muitos = Array.from({ length: 20 }, (_, n) => `assunto ${n}`).join('\n');
    expect(lerAssuntos(muitos)).toHaveLength(MAX_ASSUNTOS);
    expect(lerAssuntos(null)).toEqual([]);
  });
});

describe('busca', () => {
  it('guarda as sugestões e o custo', async () => {
    expect(await buscar()).toBe('iniciada');
    expect((await ideias.novas()).map((s) => s.titulo).sort()).toEqual(['Artigo 1', 'Artigo 2']);
    const { ultima, restantes } = await ideias.situacao();
    expect(ultima).toMatchObject({ estado: 'pronta', novas: 2, custoUsd: 0.25 });
    expect(restantes).toBe(BUSCAS_POR_DIA - 1);
  });

  it('não repete o que já sugeriu, nem o descartado', async () => {
    await buscar();
    const [s] = await ideias.novas();
    await ideias.descartar(s?.id ?? '');
    await buscar();
    expect(await ideias.novas()).toHaveLength(1);
    expect(pesquisar.mock.lastCall?.[0].jaVistos).toHaveLength(2);
    expect((await ideias.situacao()).ultima?.novas).toBe(0);
  });

  it('não começa sem chave nem sem assunto', async () => {
    expect((await criarIdeias(pg, null).iniciar()).tipo).toBe('sem-chave');
    await ideias.salvarAssuntos([]);
    expect(await buscar()).toBe('sem-assunto');
    expect(pesquisar).not.toHaveBeenCalled();
  });

  it('roda uma por vez', async () => {
    const tipos = await Promise.all([ideias.iniciar(), ideias.iniciar()]);
    await Promise.all(tipos.map(({ fim }) => fim));
    expect(tipos.map(({ tipo }) => tipo).sort()).toEqual(['iniciada', 'rodando']);
    expect(pesquisar).toHaveBeenCalledTimes(1);
  });

  it('para no limite do dia e volta depois', async () => {
    for (let i = 0; i < BUSCAS_POR_DIA; i += 1) expect(await buscar()).toBe('iniciada');
    expect(await buscar()).toBe('limite');
    relogio += 25 * 60 * 60_000;
    expect(await buscar()).toBe('iniciada');
  });

  it('falha sem gasto não conta; com gasto incerto, conta', async () => {
    pesquisar.mockRejectedValueOnce(new ErroPesquisa('Chave recusada.', 0));
    await buscar();
    const { ultima, restantes } = await ideias.situacao();
    expect(ultima).toMatchObject({ estado: 'falhou', erro: 'Chave recusada.' });
    expect(restantes).toBe(BUSCAS_POR_DIA);
    pesquisar.mockRejectedValueOnce(new ErroPesquisa('Caiu.', null));
    await buscar();
    expect((await ideias.situacao()).restantes).toBe(BUSCAS_POR_DIA - 1);
  });

  it('libera a busca que morreu com o servidor', async () => {
    pesquisar.mockReturnValueOnce(new Promise(() => {}));
    await ideias.iniciar();
    expect(await buscar()).toBe('rodando');
    relogio += 11 * 60_000;
    expect((await ideias.situacao()).ultima?.estado).toBe('falhou');
    expect(await buscar()).toBe('iniciada');
  });
});

describe('escrever', () => {
  it('cria um rascunho só, com a fonte, mesmo com clique repetido', async () => {
    const blog = criarBlog(pg);
    await buscar();
    const [s] = await ideias.novas();
    const id = await ideias.escrever(s?.id ?? '', blog.criarComFonte);
    expect(await ideias.escrever(s?.id ?? '', blog.criarComFonte)).toBe(id);
    const textos = await blog.listar();
    expect(textos).toHaveLength(1);
    expect(textos[0]).toMatchObject({ titulo: `Sobre: ${s?.titulo}`, situacao: 'rascunho' });
    expect(JSON.stringify((await blog.buscar(id ?? ''))?.conteudo)).toContain(s?.url);
    expect(await blog.criar()).not.toBe(id);
    expect(await ideias.novas()).toHaveLength(1);
  });

  it('devolve a sugestão se o rascunho falhar, e ignora id estranho', async () => {
    await buscar();
    const [s] = await ideias.novas();
    await expect(
      ideias.escrever(s?.id ?? '', () => Promise.reject(new Error('banco'))),
    ).rejects.toThrow('banco');
    expect(await ideias.novas()).toHaveLength(2);
    expect(await ideias.escrever("1' or 1=1", async () => '')).toBeNull();
  });
});
