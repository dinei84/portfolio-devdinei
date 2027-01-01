import { useState } from 'react';
import { EMISSORES, formatTon, resumir, type Dados, type Item, type Periodo } from './domain';
import { HOJE } from './fixtures';
import { Barras, Cabecalho } from './partes';

const CORES = ['#3498db', '#2ecc71', '#e74c3c', '#f1c40f', '#9b59b6'];
const numero = (n: number) => n.toLocaleString('pt-BR');

function Pizza({ itens }: { itens: readonly Item[] }) {
  const total = itens.reduce((t, i) => t + i.valor, 0);
  const inicio = (n: number) =>
    (itens.slice(0, n).reduce((t, i) => t + i.valor, 0) / (total || 1)) * 100;
  const fatias = itens.map((_, n) => `${CORES[n]} ${inicio(n)}% ${inicio(n + 1)}%`);
  return (
    <div className="erp-grafico" aria-hidden="true">
      <p className="erp-legenda">
        {itens.map((i, n) => (
          <span key={i.nome}>
            <i style={{ background: CORES[n] }} />
            {i.nome}
          </span>
        ))}
      </p>
      <div className="erp-pizza" style={{ background: `conic-gradient(${fatias.join(',')})` }} />
    </div>
  );
}

function Top(props: { titulo: string; itens: readonly Item[]; cor: string }) {
  return (
    <section className="erp-bloco">
      <h3>{props.titulo}</h3>
      <ul className="erp-top">
        {props.itens.map((i) => (
          <li key={i.nome}>
            <span>{i.nome}</span>
            <strong>{numero(i.valor)} ton</strong>
          </li>
        ))}
      </ul>
      {props.itens.length > 0 ? (
        <Barras itens={props.itens} cor={props.cor} legenda="Quantidade (ton)" />
      ) : (
        <p className="erp-vazio">Sem fretes no período.</p>
      )}
    </section>
  );
}

export function Dashboard({ dados }: { dados: Dados }) {
  const [periodo, setPeriodo] = useState<Periodo>('atual');
  const [estado, setEstado] = useState('todos');
  const [emissor, setEmissor] = useState('');
  const r = resumir(dados, periodo, estado, HOJE);
  const doEmissor = r.emissores.find((e) => e.emissor === emissor);

  return (
    <div className="erp-card">
      <Cabecalho
        titulo="Dashboard de Projeções - Transportes"
        subtitulo="Análise completa de dados e métricas de transporte"
      />
      <div className="erp-controles">
        <select
          className="erp-campo erp-filtro"
          aria-label="Período"
          value={periodo}
          onChange={(e) => setPeriodo(e.target.value as Periodo)}
        >
          <option value="atual">Mês Atual</option>
          <option value="anterior">Mês Anterior</option>
          <option value="ultimos3">Últimos 3 Meses</option>
          <option value="ultimos6">Últimos 6 Meses</option>
        </select>
        <select
          className="erp-campo erp-filtro"
          aria-label="Estado"
          value={estado}
          onChange={(e) => setEstado(e.target.value)}
        >
          <option value="todos">Todos os Estados</option>
          <option value="SC">Santa Catarina</option>
          <option value="PR">Paraná</option>
          <option value="RS">Rio Grande do Sul</option>
        </select>
      </div>

      <div className="erp-grade">
        <section className="erp-bloco erp-projecao">
          <h3>Projeção Mensal</h3>
          <p className="erp-valor" role="status">
            {numero(r.projecao)} ton
          </p>
          <Barras
            itens={[{ nome: 'Projeção Mensal', valor: r.projecao }]}
            cor="#3498db"
            legenda="Toneladas"
          />
        </section>

        <section className="erp-bloco">
          <h3>Emissor do Mês</h3>
          <select
            className="erp-campo"
            aria-label="Emissor"
            value={emissor}
            onChange={(e) => setEmissor(e.target.value)}
          >
            <option value="">Selecione um emissor</option>
            {EMISSORES.map((nome) => (
              <option key={nome}>{nome}</option>
            ))}
          </select>
          <dl className="erp-stats" aria-live="polite">
            <div>
              <dt>Ordens do Mês:</dt>
              <dd>{doEmissor?.ordens ?? 0}</dd>
            </div>
            <div>
              <dt>Caminhões do Mês:</dt>
              <dd>{doEmissor?.ordens ?? 0}</dd>
            </div>
            <div>
              <dt>Total Retirado:</dt>
              <dd>{doEmissor ? formatTon(doEmissor.totalKg) : 0} ton</dd>
            </div>
          </dl>
        </section>

        <section className="erp-bloco">
          <h3>Valor Médio por Estado</h3>
          <table className="erp-tabela erp-tabela-simples">
            <thead>
              <tr>
                <th scope="col">Estado</th>
                <th scope="col">Valor Médio (R$/ton)</th>
              </tr>
            </thead>
            <tbody>
              {r.estados.map((e) => (
                <tr key={e.nome}>
                  <td>{e.nome || 'N/A'}</td>
                  <td>R$ {e.valor}/ton</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.estados.length > 0 ? (
            <Pizza itens={r.estados.slice(0, 5)} />
          ) : (
            <p className="erp-vazio">Sem fretes no período.</p>
          )}
        </section>

        <Top titulo="Top 5 Produtos" itens={r.produtos} cor="#3498db" />
        <Top titulo="Top 5 Clientes" itens={r.clientes} cor="#9b59b6" />

        <section className="erp-bloco">
          <h3>Ranking de Emissores do Mês</h3>
          <table className="erp-tabela erp-tabela-simples">
            <thead>
              <tr>
                <th scope="col">Emissor</th>
                <th scope="col">Ordens</th>
                <th scope="col">Caminhões</th>
                <th scope="col">Total (ton)</th>
              </tr>
            </thead>
            <tbody>
              {r.emissores.map((e) => (
                <tr key={e.emissor}>
                  <td>{e.emissor}</td>
                  <td>{e.ordens}</td>
                  <td>{e.ordens}</td>
                  <td>{formatTon(e.totalKg)} ton</td>
                </tr>
              ))}
            </tbody>
          </table>
          {r.emissores.length > 0 ? (
            <Barras
              itens={r.emissores.map((e) => ({ nome: e.emissor, valor: e.totalKg / 1000 }))}
              cor="#e67e22"
              legenda="Total Retirado (ton)"
            />
          ) : (
            <p className="erp-vazio">Nenhuma ordem neste mês com esses filtros.</p>
          )}
        </section>
      </div>
    </div>
  );
}
