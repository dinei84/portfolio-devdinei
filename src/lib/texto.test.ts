import { describe, expect, it } from 'vitest';
import { gerarSlug, urlDeImagem, urlDeLink } from './blog';
import { prepararTexto } from './texto';

const t = (text: string, ...marks: object[]) => ({ type: 'text', text, marks });
const p = (...content: object[]) => ({ type: 'paragraph', content });
const h = (level: number, text: string) => ({
  type: 'heading',
  attrs: { level },
  content: [t(text)],
});
const html = (...content: object[]) => prepararTexto({ type: 'doc', content }).html;

describe('prepararTexto', () => {
  it('gera os blocos e as marcas do editor', () => {
    expect(
      html(p(t('a', { type: 'bold' }, { type: 'italic' }), { type: 'hardBreak' }, t('b'))),
    ).toBe('<p><em><strong>a</strong></em><br>b</p>');
    expect(
      html({ type: 'bulletList', content: [{ type: 'listItem', content: [p(t('x'))] }] }),
    ).toBe('<ul><li><p>x</p></li></ul>');
  });

  it('escapa HTML e descarta o que não conhece', () => {
    expect(html(p(t('<img src=x onerror=alert(1)>')))).toBe(
      '<p>&lt;img src=x onerror=alert(1)&gt;</p>',
    );
    expect(html({ type: 'script', content: [t('alert(1)')] })).toBe('alert(1)');
    expect(html(p(t('x', { type: 'constructor' })))).toBe('<p>x</p>');
    expect(html({ type: 'codeBlock', content: [t('</code><script>')] })).not.toContain('<script>');
  });

  it('não deixa passar endereço perigoso', () => {
    const link = (href: string) => html(p(t('x', { type: 'link', attrs: { href } })));
    for (const ruim of ['javascript:alert(1)', ' javascript:x', 'data:text/html,x', '//mau.com'])
      expect(link(ruim)).toBe('<p>x</p>');
    expect(link('https://a.com/"onclick="x')).not.toContain('"onclick');
    expect(html({ type: 'image', attrs: { src: 'data:image/svg+xml,x' } })).toBe('');
    expect(html({ type: 'image', attrs: { src: 'https://a.com/x.png', alt: '"><b>' } })).toContain(
      'alt="&quot;&gt;&lt;b&gt;"',
    );
  });

  it('monta o índice com ids únicos e o tempo de leitura', () => {
    const pronto = prepararTexto({
      type: 'doc',
      content: [h(2, 'Começo'), h(3, 'Detalhe'), h(2, 'Começo'), p(t('palavra '.repeat(600)))],
    });
    expect(pronto.secoes).toEqual([
      { id: 's-comeco', titulo: 'Começo' },
      { id: 's-comeco-2', titulo: 'Começo' },
    ]);
    expect(pronto.minutos).toBe(3);
  });

  it('entrada estranha não derruba a página', () => {
    for (const x of [null, 1, 'x', {}, { content: [null, 3] }])
      expect(prepararTexto(x).html).toBe('');
  });
});

it('endereços', () => {
  expect(gerarSlug('Ação & Reação: 10 dicas!')).toBe('acao-reacao-10-dicas');
  expect(gerarSlug('???')).toBe('');
  expect(urlDeImagem('https://a.com/x.png')).toBeTruthy();
  expect(urlDeImagem('http://a.com/x.png')).toBeNull();
  expect(urlDeLink('/projetos/')).toBeTruthy();
});
