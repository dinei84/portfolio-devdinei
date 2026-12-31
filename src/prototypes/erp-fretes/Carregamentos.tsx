import type { Dispatch } from 'react';
import { formatBRL } from '../../lib/money';
import {
  carregadoKg,
  formatData,
  formatTon,
  saldoKg,
  type Acao,
  type Dados,
  type Frete,
} from './domain';
import { Cabecalho, IconeMais } from './partes';

export function Carregamentos(props: { dados: Dados; frete: Frete; dispatch: Dispatch<Acao> }) {
  const { dados, frete: f, dispatch } = props;
  const lista = dados.carregamentos.filter((c) => c.freteId === f.id);
  const campos: [string, string, string?][] = [
    ['Cliente', f.cliente],
    ['Expedidor (ARMAZEM)', f.expedidor],
    ['Destinatario', f.destinatario],
    ['Recebedor', f.recebedor],
    ['Cidade Troca de NFe', f.destinotroca],
    ['Destino Final', f.destino],
    ['Produto', f.produto],
    ['Embalagem', f.embalagem],
    ['Liberado', formatTon(f.liberadoKg)],
    ['Marcado', formatTon(carregadoKg(dados, f.id))],
    ['Saldo', formatTon(saldoKg(dados, f)), 'erp-amarelo'],
    ['Frete Empresa', formatBRL(f.freteEmpresa)],
    ['Frete Motorista', formatBRL(f.freteMotorista)],
    ['Pedido', f.pedido],
    ['Operação', f.operacao],
    ['Lote', f.lote],
    ['Observações', f.observacao, 'erp-largo'],
  ];

  return (
    <div className="erp-card">
      <Cabecalho
        titulo="Listagem de Carregamentos"
        subtitulo="Controle completo de carregamentos e fretes"
      />
      <div className="erp-controles">
        <button
          type="button"
          className="erp-btn erp-btn-cinza"
          onClick={() => dispatch({ type: 'ir', tela: { nome: 'fretes' } })}
        >
          <span aria-hidden="true">←</span>
          Voltar para Lista de Fretes
        </button>
        <button
          type="button"
          className="erp-btn erp-btn-primario"
          onClick={() =>
            dispatch({ type: 'ir', tela: { nome: 'carregamento-form', freteId: f.id } })
          }
        >
          <IconeMais />
          Novo Carregamento
        </button>
      </div>

      <dl className="erp-ficha" aria-label="Dados do frete">
        {campos.map(([nome, valor, classe]) => (
          <div key={nome} className={classe}>
            <dt>{nome}</dt>
            <dd>{valor || 'N/A'}</dd>
          </div>
        ))}
      </dl>

      {lista.length === 0 ? (
        <p className="erp-vazio">Ainda nenhum Carregamento cadastrado para este Frete.</p>
      ) : (
        <div
          className="erp-tabela-wrap"
          role="region"
          aria-label="Tabela de carregamentos"
          tabIndex={0}
        >
          <table className="erp-tabela erp-tabela-cargas">
            <thead>
              <tr>
                {[
                  'Data OC',
                  'Placa',
                  'Motorista',
                  'Tipo de Veiculo',
                  'Peso Carregado',
                  'Frete Motorista',
                  'Emissor',
                  'Data do Manifesto',
                  'CTe',
                  'Data de Entrega',
                  'NFe',
                  'Observação',
                  'Telefone',
                  'Ações',
                ].map((titulo) => (
                  <th key={titulo} scope="col">
                    {titulo}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => (
                <tr
                  key={c.id}
                  className={c.nfe && c.cte && c.dataManifesto ? 'erp-manifestado' : undefined}
                >
                  <td data-label="Data OC">{formatData(c.dataoc)}</td>
                  <td data-label="Placa">{c.placa}</td>
                  <td data-label="Motorista">{c.motorista}</td>
                  <td data-label="Tipo de Veiculo">{c.tipoVeiculo}</td>
                  <td data-label="Peso Carregado" className="erp-num">
                    {formatTon(c.pesoKg)}
                  </td>
                  <td data-label="Frete Motorista" className="erp-num">
                    {formatBRL(c.freteMotorista)}
                  </td>
                  <td data-label="Emissor">{c.emissor}</td>
                  <td data-label="Data do Manifesto">{formatData(c.dataManifesto)}</td>
                  <td data-label="CTe">{c.cte || 'N/A'}</td>
                  <td data-label="Data de Entrega">{formatData(c.dataEntrega)}</td>
                  <td data-label="NFe">{c.nfe || 'N/A'}</td>
                  <td data-label="Observação">{c.observacao || 'N/A'}</td>
                  <td data-label="Telefone">{c.telefone || 'N/A'}</td>
                  <td className="erp-acoes-celula">
                    <div className="erp-acoes">
                      <button
                        type="button"
                        className="erp-editar"
                        aria-label={`Editar carregamento ${c.placa}`}
                        onClick={() =>
                          dispatch({
                            type: 'ir',
                            tela: {
                              nome: 'carregamento-form',
                              freteId: f.id,
                              carregamentoId: c.id,
                            },
                          })
                        }
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        className="erp-excluir"
                        aria-label={`Excluir carregamento ${c.placa}`}
                        onClick={() =>
                          dispatch({
                            type: 'dialogo',
                            dialogo: { tipo: 'excluir-carregamento', id: c.id },
                          })
                        }
                      >
                        Excluir
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
