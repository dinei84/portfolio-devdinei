// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { colher, normalizarUrl } from '../agente';

const ASSUNTOS = ['Postgres'];
const busca = (...resultados: [string, string][]) => ({
  type: 'web_search_tool_result',
  tool_use_id: 't',
  content: resultados.map(([url, title]) => ({ type: 'web_search_result', url, title })),
});
const resposta = (...artigos: object[]) => ({ type: 'text', text: JSON.stringify({ artigos }) });
const colherDe = (...blocos: object[]) => colher(blocos as Parameters<typeof colher>[0], ASSUNTOS);
const bom = { url: 'https://a.dev/x', assunto: 'Postgres', resumo: 'R', motivo: 'M' };

describe('normalizarUrl', () => {
  it('tira âncora e marcas de campanha', () => {
    expect(normalizarUrl('https://a.dev/x?utm_source=n&id=1#topo')).toBe('https://a.dev/x?id=1');
  });
  it('recusa o que não é https comum', () => {
    for (const url of ['http://a.dev', 'javascript:alert(1)', 'https://u:p@a.dev', 'a.dev', null])
      expect(normalizarUrl(url)).toBeNull();
  });
});

describe('colher', () => {
  it('usa o título da busca e lê o último texto', () => {
    const [s, ...resto] = colherDe(
      { type: 'text', text: 'Vou procurar.' },
      busca(['https://www.a.dev/x', 'Título real']),
      resposta({ ...bom, url: 'https://www.a.dev/x', titulo: 'Título inventado' }),
    );
    expect(resto).toEqual([]);
    expect(s).toMatchObject({ titulo: 'Título real', site: 'a.dev', dataSite: null });
  });
  it('descarta endereço inventado, assunto estranho, repetido e resumo vazio', () => {
    const achados = busca(['https://a.dev/x', 'A'], ['https://a.dev/y', 'B']);
    const lista = colherDe(
      achados,
      resposta(
        bom,
        { ...bom, url: 'https://a.dev/x#de-novo' },
        { ...bom, url: 'https://inventado.dev/' },
        { ...bom, url: 'https://a.dev/y', assunto: 'Outro' },
        { ...bom, url: 'https://a.dev/y', resumo: ' ' },
      ),
    );
    expect(lista.map(({ url }) => url)).toEqual(['https://a.dev/x']);
  });
  it('aceita busca que deu erro e lista vazia', () => {
    const erro = {
      type: 'web_search_tool_result',
      content: { type: 'web_search_tool_result_error', error_code: 'unavailable' },
    };
    expect(colherDe(erro, resposta())).toEqual([]);
  });
});
