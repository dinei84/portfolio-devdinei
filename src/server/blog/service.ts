/** Textos do blog: rascunho, publicação e leitura. Não conhece HTTP. */
import { type CamposTexto, gerarSlug, LIMITES, TEMAS, urlDeImagem } from '../../lib/blog';
import { prepararTexto } from '../../lib/texto';
import type { Db } from '../db';

export type Situacao = 'rascunho' | 'no-ar' | 'alterado';

export interface TextoEdicao extends CamposTexto {
  id: string;
  slug: string | null;
  versao: number;
  situacao: Situacao;
  atualizadoEm: Date;
}
export type TextoNaLista = Pick<
  TextoEdicao,
  'id' | 'slug' | 'titulo' | 'tema' | 'situacao' | 'atualizadoEm'
>;
export interface TextoPublicado extends CamposTexto {
  slug: string;
  publicadoEm: Date;
}
export type Resumo = Omit<TextoPublicado, 'conteudo'> & { minutos: number };

export type ErrosTexto = Partial<Record<keyof CamposTexto, string>>;
export type ResultadoSalvar =
  { tipo: 'salvo'; versao: number; situacao: Situacao } | { tipo: 'conflito' } | { tipo: 'sumiu' };
export type ResultadoPublicar =
  { tipo: 'publicado'; slug: string } | { tipo: 'erros'; erros: ErrosTexto };

const COPIA = `jsonb_build_object('titulo', titulo, 'resumo', resumo, 'tema', tema,
  'imagemUrl', imagem_url, 'imagemAlt', imagem_alt, 'conteudo', conteudo)`;
const SITUACAO = `case when publicacao is null then 'rascunho'
  when publicacao - 'minutos' = ${COPIA} then 'no-ar' else 'alterado' end as situacao`;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CONTEUDO_MAX = 400_000;

const texto = (valor: unknown, max: number) =>
  (typeof valor === 'string' ? valor : '').slice(0, max);

/** Lê o que chegou do editor. `null` quando o conteúdo não é um documento. */
export function lerCampos(form: FormData): CamposTexto | null {
  const bruto = form.get('conteudo');
  if (typeof bruto !== 'string' || bruto.length > CONTEUDO_MAX) return null;
  let conteudo: unknown;
  try {
    // O Postgres não aceita o caractere nulo em jsonb.
    conteudo = JSON.parse(bruto.replaceAll('\\u0000', ''));
  } catch {
    return null;
  }
  if (!conteudo || typeof conteudo !== 'object' || !('type' in conteudo) || conteudo.type !== 'doc')
    return null;
  const campo = (nome: string, max: number) =>
    texto(form.get(nome), max).replaceAll('\0', '').trim();
  return {
    titulo: campo('titulo', LIMITES.titulo),
    resumo: campo('resumo', LIMITES.resumo),
    tema: campo('tema', 40),
    imagemUrl: campo('imagemUrl', LIMITES.imagemUrl),
    imagemAlt: campo('imagemAlt', LIMITES.imagemAlt),
    conteudo,
  };
}

/** O que falta para o texto poder ir ao ar. Rascunho não passa por aqui: pode estar incompleto. */
export function conferir(campos: CamposTexto): ErrosTexto {
  const erros: ErrosTexto = {};
  if (!campos.titulo) erros.titulo = 'Dê um título ao texto.';
  else if (!gerarSlug(campos.titulo)) erros.titulo = 'O título precisa ter letras ou números.';
  if (!campos.resumo) erros.resumo = 'Escreva um resumo: é ele que aparece na lista do blog.';
  if (!(TEMAS as readonly string[]).includes(campos.tema)) erros.tema = 'Escolha um tema.';
  if (campos.imagemUrl && !urlDeImagem(campos.imagemUrl))
    erros.imagemUrl = 'Use um endereço completo, que comece com https://.';
  else if (campos.imagemUrl && !campos.imagemAlt)
    erros.imagemAlt = 'Descreva a imagem para quem não pode vê-la.';
  if (prepararTexto(campos.conteudo).palavras === 0) erros.conteudo = 'O texto está vazio.';
  return erros;
}

export function criarBlog(db: Db, agora: () => Date = () => new Date()) {
  async function buscar(id: string): Promise<TextoEdicao | null> {
    if (!UUID.test(id)) return null;
    const { rows } = await db.query<TextoEdicao>(
      `select id, slug, titulo, resumo, tema, imagem_url as "imagemUrl", imagem_alt as "imagemAlt",
         conteudo, versao, atualizado_em as "atualizadoEm", ${SITUACAO} from textos where id = $1`,
      [id],
    );
    return rows[0] ?? null;
  }

  return {
    buscar,

    /** Um clique repetido em "Novo texto" reaproveita o rascunho que ainda está em branco. */
    async criar(): Promise<string> {
      const { rows } = await db.query<{ id: string }>(
        `select id from textos where publicacao is null and slug is null and versao = 1 limit 1`,
      );
      if (rows[0]) return rows[0].id;
      const novo = await db.query<{ id: string }>('insert into textos default values returning id');
      return novo.rows[0]?.id ?? '';
    },

    /** Rascunho que já nasce com o link da fonte. O texto é por conta de quem escreve. */
    async criarComFonte(fonte: { url: string; titulo: string; site: string }): Promise<string> {
      const link = { type: 'link', attrs: { href: fonte.url } };
      const conteudo = {
        type: 'doc',
        content: [
          { type: 'paragraph' },
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Fonte: ' },
              { type: 'text', text: fonte.titulo, marks: [link] },
              { type: 'text', text: ` (${fonte.site})` },
            ],
          },
        ],
      };
      const { rows } = await db.query<{ id: string }>(
        // Versão 2: `criar` só reaproveita rascunho em branco, que ainda está na 1.
        'insert into textos (titulo, conteudo, versao) values ($1, $2::jsonb, 2) returning id',
        [`Sobre: ${fonte.titulo}`.slice(0, LIMITES.titulo), JSON.stringify(conteudo)],
      );
      return rows[0]?.id ?? '';
    },

    async listar(): Promise<TextoNaLista[]> {
      const { rows } = await db.query<TextoNaLista>(
        `select id, slug, titulo, tema, atualizado_em as "atualizadoEm", ${SITUACAO}
         from textos order by atualizado_em desc`,
      );
      return rows;
    },

    async salvar(id: string, versao: number, campos: CamposTexto): Promise<ResultadoSalvar> {
      if (!UUID.test(id)) return { tipo: 'sumiu' };
      const { rows } = await db.query<{ versao: number }>(
        `update textos set titulo = $3, resumo = $4, tema = $5, imagem_url = $6, imagem_alt = $7,
           conteudo = $8::jsonb, versao = versao + 1, atualizado_em = $9
         where id = $1 and versao = $2 returning versao`,
        [
          id,
          versao,
          campos.titulo,
          campos.resumo,
          campos.tema,
          campos.imagemUrl,
          campos.imagemAlt,
          JSON.stringify(campos.conteudo),
          agora(),
        ],
      );
      const atual = await buscar(id);
      if (!atual) return { tipo: 'sumiu' };
      if (!rows[0]) return { tipo: 'conflito' };
      return { tipo: 'salvo', versao: rows[0].versao, situacao: atual.situacao };
    },

    /** Copia o rascunho salvo para o site. */
    async publicar(id: string): Promise<ResultadoPublicar | null> {
      const rascunho = await buscar(id);
      if (!rascunho) return null;
      const erros = conferir(rascunho);
      if (Object.keys(erros).length > 0) return { tipo: 'erros', erros };
      const { minutos } = prepararTexto(rascunho.conteudo);
      const base = gerarSlug(rascunho.titulo);
      for (let n = 1; n < 100; n += 1) {
        const slug = rascunho.slug ?? (n === 1 ? base : `${base}-${n}`);
        const { rows } = await db.query<{ slug: string }>(
          `update textos set slug = $2, publicado_em = coalesce(publicado_em, $3),
             publicacao = ${COPIA} || jsonb_build_object('minutos', $4::int)
           where id = $1 and not exists (select 1 from textos where slug = $2 and id <> $1)
           returning slug`,
          [id, slug, agora(), minutos],
        );
        if (rows[0]) return { tipo: 'publicado', slug: rows[0].slug };
      }
      return { tipo: 'erros', erros: { titulo: 'Já há muitos textos com este título.' } };
    },

    async tirarDoAr(id: string): Promise<void> {
      if (UUID.test(id)) await db.query('update textos set publicacao = null where id = $1', [id]);
    },

    async excluir(id: string): Promise<void> {
      if (UUID.test(id)) await db.query('delete from textos where id = $1', [id]);
    },

    /** Textos no ar, do mais novo para o mais antigo. */
    async publicados({ tema, limite = 100 }: { tema?: string | undefined; limite?: number } = {}) {
      const { rows } = await db.query<{ slug: string; em: Date; p: Omit<Resumo, 'slug'> }>(
        `select slug, publicado_em as em, publicacao - 'conteudo' as p from textos
         where publicacao is not null and ($1::text is null or publicacao->>'tema' = $1)
         order by publicado_em desc, slug limit $2`,
        [tema ?? null, limite],
      );
      return rows.map(({ slug, em, p }): Resumo => ({ ...p, slug, publicadoEm: em }));
    },

    async ler(slug: string): Promise<TextoPublicado | null> {
      const { rows } = await db.query<{ slug: string; em: Date; p: CamposTexto }>(
        'select slug, publicado_em as em, publicacao as p from textos where slug = $1 and publicacao is not null',
        [slug],
      );
      const linha = rows[0];
      return linha ? { ...linha.p, slug: linha.slug, publicadoEm: linha.em } : null;
    },
  };
}
