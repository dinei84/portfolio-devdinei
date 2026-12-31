/**
 * Transforma o documento do editor em HTML. É uma lista do que pode sair, não do que é proibido:
 * nó, marca ou endereço desconhecido some, e todo texto é escapado. Por isso o resultado pode ir
 * para a página sem outro filtro.
 */
import { gerarSlug, urlDeImagem, urlDeLink } from './blog';

interface No {
  type?: unknown;
  text?: unknown;
  attrs?: Record<string, unknown>;
  marks?: unknown;
  content?: unknown;
}

export interface TextoPronto {
  html: string;
  /** Subtítulos de primeiro nível, para o índice. */
  secoes: { id: string; titulo: string }[];
  minutos: number;
  palavras: number;
}

const PALAVRAS_POR_MINUTO = 200;
const PROFUNDIDADE = 20;

const escapar = (texto: string) =>
  texto.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

const filhos = (no: No): No[] => (Array.isArray(no.content) ? no.content.filter(Boolean) : []);

const textoPuro = (no: No, nivel = 0): string =>
  nivel > PROFUNDIDADE
    ? ''
    : typeof no.text === 'string'
      ? no.text
      : filhos(no)
          .map((f) => textoPuro(f, nivel + 1))
          .join(no.type === 'doc' || /List|Item|quote/.test(String(no.type)) ? ' ' : '');

const MARCAS: Record<string, string> = {
  bold: 'strong',
  italic: 'em',
  underline: 'u',
  strike: 's',
  code: 'code',
};
const BLOCOS: Record<string, string> = {
  paragraph: 'p',
  bulletList: 'ul',
  orderedList: 'ol',
  listItem: 'li',
  blockquote: 'blockquote',
};

function marcar(html: string, marcas: unknown): string {
  if (!Array.isArray(marcas)) return html;
  return (marcas as No[]).reduce((dentro, marca) => {
    const tipo = String(marca?.type);
    if (tipo === 'link') {
      const href = urlDeLink(marca.attrs?.href);
      if (!href) return dentro;
      const fora = /^https?:/i.test(href) ? ' rel="noopener noreferrer"' : '';
      return `<a href="${escapar(href)}"${fora}>${dentro}</a>`;
    }
    const tag = Object.hasOwn(MARCAS, tipo) ? MARCAS[tipo] : undefined;
    return tag ? `<${tag}>${dentro}</${tag}>` : dentro;
  }, html);
}

export function prepararTexto(conteudo: unknown): TextoPronto {
  const doc = (conteudo && typeof conteudo === 'object' ? conteudo : {}) as No;
  const secoes: TextoPronto['secoes'] = [];
  const ids = new Set<string>();

  const idUnico = (titulo: string) => {
    const base = `s-${gerarSlug(titulo) || 'parte'}`;
    let id = base;
    for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`;
    ids.add(id);
    return id;
  };

  const gerar = (no: No, nivel: number): string => {
    if (nivel > PROFUNDIDADE) return '';
    if (no.type === 'text')
      return typeof no.text === 'string' ? marcar(escapar(no.text), no.marks) : '';
    const dentro = () =>
      filhos(no)
        .map((f) => gerar(f, nivel + 1))
        .join('');
    switch (no.type) {
      case 'heading': {
        const titulo = textoPuro(no).trim();
        if (!titulo) return '';
        const h = no.attrs?.level === 3 ? 'h3' : 'h2';
        const id = idUnico(titulo);
        if (h === 'h2') secoes.push({ id, titulo });
        return `<${h} id="${id}">${dentro()}</${h}>`;
      }
      case 'image': {
        const src = urlDeImagem(no.attrs?.src);
        if (!src) return '';
        const alt = typeof no.attrs?.alt === 'string' ? no.attrs.alt : '';
        return `<img src="${escapar(src)}" alt="${escapar(alt)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">`;
      }
      case 'codeBlock':
        return `<pre tabindex="0"><code>${escapar(textoPuro(no))}</code></pre>`;
      case 'hardBreak':
        return '<br>';
      case 'horizontalRule':
        return '<hr>';
      default: {
        const tipo = String(no.type);
        const tag = Object.hasOwn(BLOCOS, tipo) ? BLOCOS[tipo] : undefined;
        if (!tag) return dentro();
        const html = dentro();
        // Linha em branco do editor: o espaço entre parágrafos já é do estilo da página.
        return tag === 'p' && !html ? '' : `<${tag}>${html}</${tag}>`;
      }
    }
  };

  const html = gerar({ ...doc, type: 'doc' }, 0);
  const palavras = textoPuro({ ...doc, type: 'doc' })
    .split(/\s+/)
    .filter(Boolean).length;
  return {
    html,
    secoes,
    palavras,
    minutos: Math.max(1, Math.round(palavras / PALAVRAS_POR_MINUTO)),
  };
}
