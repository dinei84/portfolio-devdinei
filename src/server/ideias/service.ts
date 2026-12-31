/** Ideias: assuntos, buscas e sugestões. Não conhece HTTP nem a API da Claude. */
import type { Db } from '../db';
import { ErroPesquisa, type Pesquisar, type Sugestao } from './agente';

export const BUSCAS_POR_DIA = 5;
export const MAX_ASSUNTOS = 8;
export const ASSUNTO_MAX = 80;
const DIA_MS = 24 * 60 * 60_000;
/** Acima do prazo do agente: busca mais velha que isto morreu com o servidor. */
const ABANDONADA_MS = 10 * 60_000;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface Busca {
  estado: 'rodando' | 'pronta' | 'falhou';
  iniciadaEm: Date;
  novas: number;
  erro: string | null;
  custoUsd: number | null;
}
export type SugestaoSalva = Sugestao & { id: string };
export type Inicio = 'iniciada' | 'rodando' | 'limite' | 'sem-assunto' | 'sem-chave';

/** Um assunto por linha, sem repetir. */
export function lerAssuntos(valor: unknown): string[] {
  const linhas = (typeof valor === 'string' ? valor : '')
    .replaceAll('\0', '')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim().slice(0, ASSUNTO_MAX).trim())
    .filter(Boolean);
  return [...new Set(linhas)].slice(0, MAX_ASSUNTOS);
}

/** `pesquisar` nulo: falta a chave da API. */
export function criarIdeias(
  db: Db,
  pesquisar: Pesquisar | null,
  agora: () => Date = () => new Date(),
) {
  async function assuntos(): Promise<string[]> {
    const { rows } = await db.query<{ assuntos: string[] }>('select assuntos from pesquisa');
    return rows[0]?.assuntos ?? [];
  }

  const encerrarAbandonadas = () =>
    db.query(
      `update buscas set estado = 'falhou', terminada_em = $1,
         erro = 'A busca foi interrompida porque o servidor parou.'
       where estado = 'rodando' and iniciada_em < $2`,
      [agora(), new Date(agora().getTime() - ABANDONADA_MS)],
    );

  /** Buscas que contam para o limite: todas, menos as que falharam sem gastar nada. */
  async function usadasHoje(): Promise<number> {
    const { rows } = await db.query<{ total: number }>(
      `select count(*)::int as total from buscas
       where iniciada_em > $1 and (estado <> 'falhou' or custo_usd is null or custo_usd > 0)`,
      [new Date(agora().getTime() - DIA_MS)],
    );
    return rows[0]?.total ?? 0;
  }

  async function guardar(buscaId: string, sugestoes: Sugestao[]): Promise<number> {
    let novas = 0;
    for (const s of sugestoes) {
      const { rows } = await db.query(
        `insert into sugestoes
           (busca_id, url, titulo, site, data_site, assunto, resumo, motivo, criada_em)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9) on conflict (url) do nothing returning id`,
        [buscaId, s.url, s.titulo, s.site, s.dataSite, s.assunto, s.resumo, s.motivo, agora()],
      );
      novas += rows.length;
    }
    return novas;
  }

  async function executar(id: string, lista: string[], agente: Pesquisar): Promise<void> {
    let custoUsd: number | null = null;
    try {
      const { rows } = await db.query<{ url: string }>(
        'select url from sugestoes order by criada_em desc limit 100',
      );
      const colheita = await agente({
        assuntos: lista,
        jaVistos: rows.map(({ url }) => url),
        agora: agora(),
      });
      custoUsd = colheita.custoUsd;
      const novas = await guardar(id, colheita.sugestoes);
      await db.query(
        `update buscas set estado = 'pronta', terminada_em = $2, novas = $3, custo_usd = $4
         where id = $1`,
        [id, agora(), novas, custoUsd],
      );
    } catch (error) {
      const conhecido = error instanceof ErroPesquisa;
      if (!conhecido) console.error('ideias:', error);
      await db.query(
        `update buscas set estado = 'falhou', terminada_em = $2, erro = $3, custo_usd = $4
         where id = $1`,
        [
          id,
          agora(),
          conhecido ? error.message : 'Não deu para guardar as sugestões.',
          conhecido ? error.custoUsd : custoUsd,
        ],
      );
    }
  }

  return {
    assuntos,
    temChave: pesquisar !== null,

    async salvarAssuntos(lista: string[]): Promise<void> {
      await db.query('update pesquisa set assuntos = $1', [lista]);
    },

    /** Começa e volta logo: a busca leva minutos. `fim` serve aos testes. */
    async iniciar(): Promise<{ tipo: Inicio; fim?: Promise<void> }> {
      if (!pesquisar) return { tipo: 'sem-chave' };
      const lista = await assuntos();
      if (lista.length === 0) return { tipo: 'sem-assunto' };
      await encerrarAbandonadas();
      // O índice único deixa passar uma só, mesmo com dois cliques ao mesmo tempo.
      if ((await usadasHoje()) >= BUSCAS_POR_DIA) return { tipo: 'limite' };
      const { rows } = await db.query<{ id: string }>(
        `insert into buscas (iniciada_em) values ($1)
         on conflict (estado) where estado = 'rodando' do nothing returning id`,
        [agora()],
      );
      if (!rows[0]) return { tipo: 'rodando' };
      const fim = executar(rows[0].id, lista, pesquisar).catch((error: unknown) =>
        console.error('ideias:', error),
      );
      return { tipo: 'iniciada', fim };
    },

    async situacao(): Promise<{ ultima: Busca | null; restantes: number }> {
      await encerrarAbandonadas();
      const { rows } = await db.query<Busca>(
        `select estado, iniciada_em as "iniciadaEm", novas, erro, custo_usd::float8 as "custoUsd"
         from buscas order by iniciada_em desc limit 1`,
      );
      return {
        ultima: rows[0] ?? null,
        restantes: Math.max(0, BUSCAS_POR_DIA - (await usadasHoje())),
      };
    },

    async novas(): Promise<SugestaoSalva[]> {
      const { rows } = await db.query<SugestaoSalva>(
        `select id, url, titulo, site, data_site as "dataSite", assunto, resumo, motivo
         from sugestoes where estado = 'nova' order by criada_em desc, id limit 60`,
      );
      return rows;
    },

    async descartar(id: string): Promise<void> {
      if (UUID.test(id))
        await db.query(
          `update sugestoes set estado = 'descartada' where id = $1 and estado = 'nova'`,
          [id],
        );
    },

    /** Marca como usada e cria o rascunho. Clicar duas vezes leva ao mesmo texto. */
    async escrever(
      id: string,
      criarRascunho: (fonte: Pick<Sugestao, 'url' | 'titulo' | 'site'>) => Promise<string>,
    ): Promise<string | null> {
      if (!UUID.test(id)) return null;
      const { rows } = await db.query<SugestaoSalva>(
        `update sugestoes set estado = 'usada' where id = $1 and estado = 'nova'
         returning id, url, titulo, site`,
        [id],
      );
      if (rows[0]) {
        try {
          const textoId = await criarRascunho(rows[0]);
          await db.query('update sugestoes set texto_id = $2 where id = $1', [id, textoId]);
          return textoId;
        } catch (error) {
          await db.query(`update sugestoes set estado = 'nova' where id = $1`, [id]);
          throw error;
        }
      }
      const feita = await db.query<{ textoId: string | null }>(
        'select texto_id as "textoId" from sugestoes where id = $1',
        [id],
      );
      return feita.rows[0]?.textoId ?? null;
    },
  };
}
