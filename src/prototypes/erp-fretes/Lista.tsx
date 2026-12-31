import { useState, type Dispatch } from 'react';
import { InfoTip } from '../../components/InfoTip';
import { formatBRL } from '../../lib/money';
import {
  CENTROS,
  filtrarFretes,
  formatData,
  formatTon,
  freteAntigo,
  type Acao,
  type Dados,
} from './domain';
import { HOJE } from './fixtures';
import { Cabecalho, IconeMais } from './partes';

export function Lista({ dados, dispatch }: { dados: Dados; dispatch: Dispatch<Acao> }) {
  const [busca, setBusca] = useState('');
  const [centro, setCentro] = useState('');
  const linhas = filtrarFretes(dados, busca, centro);
  const saldoTotal = linhas.reduce((total, l) => total + l.saldo, 0);

  return (
    <div className="erp-card">
      <Cabecalho
        preto
        titulo="Lista de Fretes"
        subtitulo="Gerenciamento completo de fretes e carregamentos"
      />
      <div className="erp-controles">
        <select
          className="erp-campo erp-filtro"
          aria-label="Centro de custo"
          value={centro}
          onChange={(e) => setCentro(e.target.value)}
        >
          <option value="">Todos os Centros de Custo</option>
          {Object.entries(CENTROS).map(([valor, nome]) => (
            <option key={valor} value={valor}>
              {nome}
            </option>
          ))}
        </select>
        <input
          type="text"
          className="erp-campo erp-busca"
          aria-label="Buscar frete"
          placeholder="Buscar frete..."
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />
        <button
          type="button"
          className="erp-btn erp-btn-primario"
          onClick={() => dispatch({ type: 'ir', tela: { nome: 'frete-form' } })}
        >
          <IconeMais />
          Novo Frete
        </button>
      </div>

      <div className="erp-resumo">
        <strong className="erp-saldo" role="status">
          Saldo Total: {formatTon(saldoTotal)} Ton
        </strong>
        <InfoTip
          nome="cores da lista"
          texto="A cor da linha mostra o centro de custo: cinza é Ferro, azul é Porto Sul, verde é Porto Norte e branco é Fertilizante. Rosa avisa que o frete foi aberto há mais de 30 dias."
        />
      </div>

      <div className="erp-tabela-wrap" role="region" aria-label="Tabela de fretes" tabIndex={0}>
        <table className="erp-tabela erp-tabela-fretes">
          <thead>
            <tr>
              <th scope="col">Data</th>
              <th scope="col">Cliente</th>
              <th scope="col">Destino</th>
              <th scope="col">Pedido</th>
              <th scope="col">Produto</th>
              <th scope="col">Frete Empresa</th>
              <th scope="col">Liberado</th>
              <th scope="col">Carregado</th>
              <th scope="col">Saldo</th>
              <th scope="col">Ações</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(({ frete: f, carregado, saldo }) => {
              const antigo = freteAntigo(f.data, HOJE);
              const abrir = () =>
                dispatch({ type: 'ir', tela: { nome: 'carregamentos', freteId: f.id } });
              const alvo = `frete ${f.pedido}, ${f.cliente}`;
              return (
                <tr
                  key={f.id}
                  data-cor={antigo ? 'antigo' : f.centro}
                  onClick={(e) => {
                    if (!(e.target as Element).closest('button')) abrir();
                  }}
                >
                  <td data-label="Data">
                    {formatData(f.data)}
                    <span className="sr-only">
                      {`, centro de custo ${CENTROS[f.centro]}${antigo ? ', mais de 30 dias' : ''}`}
                    </span>
                  </td>
                  <td data-label="Cliente">{f.cliente}</td>
                  <td data-label="Destino" className="erp-destino">
                    {f.destino}
                  </td>
                  <td data-label="Pedido">{f.pedido || 'N/A'}</td>
                  <td data-label="Produto">{f.produto || 'N/A'}</td>
                  <td data-label="Frete Empresa" className="erp-num">
                    {formatBRL(f.freteEmpresa)}
                  </td>
                  <td data-label="Liberado" className="erp-num">
                    {formatTon(f.liberadoKg)} Ton
                  </td>
                  <td data-label="Carregado" className="erp-num erp-amarelo">
                    {formatTon(carregado)} Ton
                  </td>
                  <td data-label="Saldo" className="erp-num">
                    {formatTon(saldo)} Ton
                  </td>
                  <td className="erp-acoes-celula">
                    <div className="erp-acoes">
                      <button
                        type="button"
                        className="erp-visualizar"
                        aria-label={`Visualizar ${alvo}`}
                        onClick={() =>
                          dispatch({ type: 'dialogo', dialogo: { tipo: 'detalhes', id: f.id } })
                        }
                      >
                        Visualizar
                      </button>
                      <button
                        type="button"
                        className="erp-editar"
                        aria-label={`Editar ${alvo}`}
                        onClick={() =>
                          dispatch({ type: 'ir', tela: { nome: 'frete-form', freteId: f.id } })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="erp-excluir"
                        aria-label={`Excluir ${alvo}`}
                        onClick={() =>
                          dispatch({
                            type: 'dialogo',
                            dialogo: { tipo: 'excluir-frete', id: f.id },
                          })
                        }
                      >
                        Excluir
                      </button>
                      <button
                        type="button"
                        className="erp-carregar"
                        aria-label={`Carregamentos do ${alvo}`}
                        onClick={abrir}
                      >
                        Carregamentos
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {linhas.length === 0 && (
              <tr>
                <td colSpan={10} className="erp-vazio">
                  Nenhum frete encontrado.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
