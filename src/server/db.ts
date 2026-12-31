import pg from 'pg';

/** O mínimo que o login usa do banco. Nos testes, é o PGlite. */
export interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

export function conectar(url: string): Db {
  const pool = new pg.Pool({ connectionString: url, max: 5, connectionTimeoutMillis: 5000 });
  // Sem isto, uma queda do banco com a conexão parada derrubaria o servidor.
  pool.on('error', (error) => console.error('banco:', error.message));
  return {
    query: async <T>(sql: string, params: unknown[] = []) => {
      const { rows } = await pool.query(sql, params);
      return { rows: rows as T[] };
    },
  };
}
