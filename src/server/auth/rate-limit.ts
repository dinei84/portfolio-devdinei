/** Limite de tentativas no banco: vale para todas as instâncias e sobrevive a reinício. */
import type { Db } from '../db';
import { assinar } from './keys';

export interface Regra {
  nome: string;
  /** IP, e-mail ou id. Vira HMAC antes de ir para o banco. */
  valor: string;
  max: number;
  janelaMs: number;
}

const chaveDe = (chave: Uint8Array, { nome, valor }: Pick<Regra, 'nome' | 'valor'>) =>
  `${nome}:${assinar(chave, `${nome}|${valor}`)}`;

/**
 * Conta uma tentativa em cada regra. Devolve 0 se todas permitem, ou quantos segundos esperar.
 * Conta e lê num comando só: requisições ao mesmo tempo não furam o limite.
 */
export async function contar(
  db: Db,
  chave: Uint8Array,
  agora: Date,
  regras: Regra[],
): Promise<number> {
  let espera = 0;
  for (const regra of regras) {
    const { rows } = await db.query<{ hits: number; reset_at: Date }>(
      `insert into rate_limits as r (key, hits, reset_at) values ($1, 1, $2)
       on conflict (key) do update set
         hits = case when r.reset_at <= $3 then 1 else r.hits + 1 end,
         reset_at = case when r.reset_at <= $3 then excluded.reset_at else r.reset_at end
       returning hits, reset_at`,
      [chaveDe(chave, regra), new Date(agora.getTime() + regra.janelaMs), agora],
    );
    const linha = rows[0];
    if (linha && linha.hits > regra.max) {
      espera = Math.max(espera, Math.ceil((linha.reset_at.getTime() - agora.getTime()) / 1000));
    }
  }
  return espera;
}

export async function zerar(db: Db, chave: Uint8Array, nome: string, valor: string) {
  await db.query('delete from rate_limits where key = $1', [chaveDe(chave, { nome, valor })]);
}

/** Em IPv6, cada casa recebe uma faixa /64 inteira: o limite vale para a faixa, não para o IP. */
export function origemDoIp(ip: string): string {
  const v4 = /^(?:::ffff:)?(\d+\.\d+\.\d+\.\d+)$/i.exec(ip)?.[1];
  if (v4) return v4;
  const [inicio = '', fim] = ip.toLowerCase().split('%')[0]?.split('::') ?? [];
  const a = inicio ? inicio.split(':') : [];
  const b = fim ? fim.split(':') : [];
  const zeros = fim === undefined ? [] : Array(Math.max(0, 8 - a.length - b.length)).fill('0');
  return [...a, ...zeros, ...b]
    .slice(0, 4)
    .map((grupo: string) => grupo.replace(/^0+(?=.)/, ''))
    .join(':');
}

/**
 * IP de quem chamou. O X-Forwarded-For pode ser forjado pelo visitante; só a parte escrita pelos
 * `saltos` proxies de confiança, contada a partir do fim, serve.
 */
export function ipDoVisitante(conexao: string, encaminhado: string | null, saltos: number): string {
  if (saltos <= 0 || !encaminhado) return conexao;
  const ips = encaminhado.split(',').map((ip) => ip.trim());
  return ips[ips.length - saltos] || conexao;
}
