import { useEffect, useId, useRef, useState } from 'react';
import { InfoTip } from '../../components/InfoTip';
import { formatBRL, sumCents } from '../../lib/money';
import {
  acharConsignacao,
  acharLivro,
  acharStand,
  calcularAcerto,
  emAberto,
  erroNaCorrecao,
  itemEditavel,
  saldoDoItem,
  type Consignacao,
  type StatusConsignacao,
} from './domain';
import {
  Dialogo,
  Erro,
  formatarData,
  Icone,
  plural,
  SeloConsignacao,
  Titulo,
  type TelaProps,
} from './ui';

const FILTROS: readonly (readonly [StatusConsignacao | '', string])[] = [
  ['', 'Todas'],
  ['OPEN', 'Abertas'],
  ['OVERDUE', 'Vencidas'],
  ['CLOSED', 'Fechadas'],
];

export function Consignacoes({ state, dispatch }: TelaProps) {
  const [standId, setStandId] = useState('');
  const [status, setStatus] = useState<StatusConsignacao | ''>('');
  const visiveis = state.consignacoes.filter(
    (opcao) => (!standId || opcao.standId === standId) && (!status || opcao.status === status),
  );
  return (
    <>
      <Titulo sub={plural(visiveis.length, 'consignação encontrada', 'consignações encontradas')}>
        Consignações
      </Titulo>
      <div className="lm-bloco">
        <select
          className="lm-campo lm-campo--curto"
          aria-label="Filtrar por stand"
          value={standId}
          onChange={(event) => setStandId(event.target.value)}
        >
          <option value="">Todos os stands</option>
          {state.stands.map((stand) => (
            <option key={stand.id} value={stand.id}>
              {stand.nome}
            </option>
          ))}
        </select>
      </div>
      <div className="lm-bloco">
        <div className="lm-abas" role="group" aria-label="Filtrar por status">
          {FILTROS.map(([valor, rotulo]) => (
            <button
              key={rotulo}
              type="button"
              aria-pressed={status === valor}
              onClick={() => setStatus(valor)}
            >
              {rotulo}
            </button>
          ))}
        </div>
      </div>
      <div className="lm-bloco lm-bloco--tabela">
        {visiveis.length === 0 ? (
          <div className="lm-vazio">
            <Icone nome="pacote" tamanho={48} />
            <p>Nenhuma consignação encontrada</p>
          </div>
        ) : (
          <table className="lm-tabela" aria-label="Consignações">
            <thead>
              <tr>
                <th scope="col">Stand</th>
                <th scope="col">Criação</th>
                <th scope="col">Retorno esperado</th>
                <th scope="col">Status</th>
                <th scope="col">Itens</th>
                <th scope="col" className="lm-direita">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((opcao) => {
                const nome = acharStand(state, opcao.standId)?.nome;
                return (
                  <tr key={opcao.id}>
                    <td>
                      <b>{nome}</b>
                    </td>
                    <td data-rotulo="Criação">{formatarData(opcao.criada)}</td>
                    <td data-rotulo="Retorno esperado">{formatarData(opcao.retorno)}</td>
                    <td data-rotulo="Status">
                      <SeloConsignacao status={opcao.status} />
                    </td>
                    <td data-rotulo="Itens">{opcao.itens.length}</td>
                    <td className="lm-direita">
                      <button
                        type="button"
                        className="lm-botao lm-botao--mini"
                        aria-label={`Ver detalhes de ${nome}, ${opcao.protocolo}`}
                        onClick={() =>
                          dispatch({ type: 'navegar', tela: { nome: 'consignacao', id: opcao.id } })
                        }
                      >
                        <Icone nome="olho" tamanho={14} />
                        Ver detalhes
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}

type DetalheProps = TelaProps & { consignacao: Consignacao };

function PreConta({
  state,
  consignacao,
  onFechar,
}: Omit<DetalheProps, 'dispatch'> & { onFechar: () => void }) {
  const stand = acharStand(state, consignacao.standId);
  const total = sumCents(
    ...consignacao.itens.map((item) => item.enviado * item.precoNaTransferencia),
  );
  return (
    <Dialogo
      largura="tela"
      rotulo="Pré-visualização da Pré-conta de Entrega"
      titulo="Pré-visualização: Pré-conta de Entrega"
      onFechar={onFechar}
    >
      <div className="lm-papel">
        <div className="lm-papel-topo">
          <h4>Pré-conta de Entrega</h4>
          <p>Documento de auditoria interna, sem valor fiscal</p>
        </div>
        <dl>
          <div>
            <dt>Stand: </dt>
            <dd>{stand?.nome}</dd>
          </div>
          <div>
            <dt>Igreja: </dt>
            <dd>{stand?.igreja}</dd>
          </div>
          <div>
            <dt>Data: </dt>
            <dd>{formatarData(consignacao.criada)}</dd>
          </div>
        </dl>
        <table aria-label="Produtos avulsos">
          <caption>Produtos avulsos</caption>
          <thead>
            <tr>
              <th scope="col">Produto</th>
              <th scope="col">Qtd</th>
              <th scope="col">Preço Un.</th>
              <th scope="col">Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {consignacao.itens.map((item) => {
              const livro = acharLivro(state, item.livroId);
              return (
                <tr key={item.livroId}>
                  <td>
                    <b>{livro?.titulo}</b> <small>ISBN {livro?.isbn}</small>
                  </td>
                  <td>{item.enviado}</td>
                  <td>{formatBRL(item.precoNaTransferencia)}</td>
                  <td>{formatBRL(item.enviado * item.precoNaTransferencia)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="lm-papel-total">
          <span>Total Geral</span>
          <span>{formatBRL(total)}</span>
        </p>
      </div>
    </Dialogo>
  );
}

function MudarItem({
  state,
  dispatch,
  consignacao,
  livroId,
  tipo,
  onFechar,
}: DetalheProps & { livroId: string; tipo: 'corrigir' | 'remover'; onFechar: () => void }) {
  const id = useId();
  const item = consignacao.itens.find((opcao) => opcao.livroId === livroId);
  const titulo = acharLivro(state, livroId)?.titulo ?? '';
  const [quantidade, setQuantidade] = useState(String(item?.enviado ?? ''));
  const [motivo, setMotivo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const corrigir = tipo === 'corrigir';
  const ultimo = consignacao.itens.length === 1;

  const confirmar = () => {
    const alvo = { id: consignacao.id, livroId, motivo };
    if (corrigir) {
      const problema = erroNaCorrecao(state, alvo.id, livroId, Number(quantidade), motivo);
      if (problema) return setErro(problema);
      dispatch({ type: 'corrigirItem', ...alvo, quantidade: Number(quantidade) });
    } else {
      if (!motivo.trim()) {
        return setErro(`Informe o motivo ${ultimo ? 'do cancelamento' : 'da remoção'}`);
      }
      dispatch({ type: 'removerItem', ...alvo });
    }
    onFechar();
  };

  let nome = 'Corrigir quantidade';
  if (!corrigir) nome = ultimo ? 'Cancelar consignação inteira?' : 'Remover item?';
  let acao = 'Confirmar correção';
  if (!corrigir) acao = ultimo ? 'Cancelar consignação' : 'Remover item';

  return (
    <Dialogo
      rotulo={nome}
      titulo={nome}
      onFechar={onFechar}
      rodape={
        <>
          <button type="button" className="lm-botao lm-botao--texto" onClick={onFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className={`lm-botao ${corrigir ? 'lm-botao--cheio' : 'lm-botao--perigo'}`}
            onClick={confirmar}
          >
            {acao}
          </button>
        </>
      }
    >
      <p>
        {corrigir
          ? titulo
          : ultimo
            ? `"${titulo}" é o único item desta consignação. Removê-lo vai cancelar a consignação inteira e devolver todo o estoque para o depósito.`
            : `"${titulo}" será removido desta consignação e o estoque devolvido para o depósito.`}
      </p>
      {erro && <Erro>{erro}</Erro>}
      {corrigir && (
        <div>
          <label className="lm-rotulo" htmlFor={`${id}-qtd`}>
            Nova quantidade enviada
          </label>
          <input
            id={`${id}-qtd`}
            className="lm-campo"
            type="number"
            min={1}
            value={quantidade}
            onChange={(event) => setQuantidade(event.target.value)}
          />
          <p className="lm-ajuda">Atual: {item?.enviado}</p>
        </div>
      )}
      <div>
        <label className="lm-rotulo" htmlFor={`${id}-motivo`}>
          Motivo {corrigir ? 'da correção' : ultimo ? 'do cancelamento' : 'da remoção'}
        </label>
        <textarea
          id={`${id}-motivo`}
          className="lm-campo"
          rows={3}
          placeholder={
            corrigir
              ? 'Ex.: quantidade lançada errada na hora da transferência'
              : 'Ex.: pacote errado enviado pro stand errado'
          }
          value={motivo}
          onChange={(event) => setMotivo(event.target.value)}
        />
      </div>
    </Dialogo>
  );
}

/** Contagem do que voltou. Mostra só os títulos: enviado, vendido e saldo ficam fora da tela. */
function Conferencia({ state, dispatch, consignacao }: DetalheProps) {
  const id = useId();
  const form = useRef<HTMLFormElement>(null);
  const { contagem = {}, erro } = state.conferencia ?? {};
  useEffect(() => {
    form.current?.querySelector('input')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (erro) form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus();
  }, [erro]);
  return (
    <form
      ref={form}
      className="lm-bloco lm-bloco--tabela"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        dispatch({ type: 'enviarConferencia' });
      }}
    >
      <div className="lm-bloco-topo">
        <h3>Conferência de retorno</h3>
        <InfoTip
          nome="Conferência às cegas"
          texto="No sistema real, a API só revela enviado e consumido depois que a contagem é enviada. Esta tela foi criada para o protótipo, para mostrar essa regra."
        />
        <p>Conte os exemplares que voltaram. Digite 0 para o que não voltou.</p>
      </div>
      <ul className="lm-contagem">
        {consignacao.itens.map(({ livroId }) => {
          const livro = acharLivro(state, livroId);
          const invalido = erro?.livroId === livroId;
          return (
            <li key={livroId}>
              <span className="lm-quadro lm-quadro--menor">
                <Icone nome="pacote" tamanho={14} />
              </span>
              <label htmlFor={`${id}-${livroId}`}>
                <b>{livro?.titulo}</b>
                <small>ISBN {livro?.isbn}</small>
              </label>
              <input
                id={`${id}-${livroId}`}
                className="lm-campo"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="Qtd"
                aria-invalid={invalido}
                aria-describedby={invalido ? `${id}-erro` : undefined}
                value={contagem[livroId] ?? ''}
                onChange={(event) =>
                  dispatch({ type: 'contar', livroId, valor: event.target.value })
                }
              />
              {invalido && <Erro id={`${id}-erro`}>{erro.texto}</Erro>}
            </li>
          );
        })}
      </ul>
      <div className="lm-bloco-pe">
        <button type="submit" className="lm-botao lm-botao--cheio">
          Enviar conferência
        </button>
      </div>
    </form>
  );
}

function CartaoAcerto({ dispatch, consignacao }: DetalheProps) {
  const { acerto, recebimento } = consignacao;
  const conta = acerto ?? calcularAcerto(consignacao);
  const faltam = consignacao.itens.reduce((soma, item) => soma + saldoDoItem(item), 0);
  return (
    <section className="lm-bloco lm-acerto" aria-label="Acerto">
      <div>
        <h3>Acerto</h3>
        <p>
          {acerto
            ? 'Esta consignação possui um acerto financeiro registrado.'
            : 'Retorno conferido. Revise os valores antes de fechar.'}
        </p>
        <dl className="lm-numeros">
          <div>
            <dt>Protocolo de recebimento</dt>
            <dd>{recebimento}</dd>
          </div>
          {acerto && (
            <div>
              <dt>Número do acerto</dt>
              <dd>{acerto.numero}</dd>
            </div>
          )}
        </dl>
        {faltam > 0 && (
          <p className="lm-atencao">
            <Icone nome="alerta" tamanho={16} />
            {plural(faltam, 'exemplar', 'exemplares')} sem venda nem devolução.
          </p>
        )}
      </div>
      <div>
        <dl className="lm-conta">
          <div>
            <dt>Vendas ({conta.unidades} un.)</dt>
            <dd>{formatBRL(conta.vendas)}</dd>
          </div>
          <div>
            <dt>Descontos</dt>
            <dd>{formatBRL(conta.descontos)}</dd>
          </div>
          <div>
            <dt>Perdas registradas</dt>
            <dd>{formatBRL(conta.perdas)}</dd>
          </div>
          <div>
            <dt>Total devido</dt>
            <dd data-testid="total-devido">{formatBRL(conta.total)}</dd>
          </div>
        </dl>
        {!acerto && (
          <button
            type="button"
            className="lm-botao lm-botao--cheio"
            onClick={() => dispatch({ type: 'fecharAcerto', id: consignacao.id })}
          >
            Fechar acerto
          </button>
        )}
      </div>
    </section>
  );
}

export function Detalhe({ state, dispatch, id }: TelaProps & { id: string }) {
  const [preConta, setPreConta] = useState(false);
  const [mudanca, setMudanca] = useState<{ tipo: 'corrigir' | 'remover'; livroId: string } | null>(
    null,
  );
  const consignacao = acharConsignacao(state, id);
  if (!consignacao) return <p className="lm-vazio">Consignação não encontrada</p>;

  const stand = acharStand(state, consignacao.standId);
  const contando = state.conferencia?.consignacaoId === id;
  const aguardaRetorno = emAberto(consignacao) && !consignacao.recebimento;
  const voltar = () => dispatch({ type: 'navegar', tela: { nome: 'consignacoes' } });

  return (
    <>
      <div className="lm-detalhe-topo">
        <button
          type="button"
          className="lm-botao lm-botao--quadrado"
          aria-label="Voltar para Consignações"
          onClick={voltar}
        >
          <Icone nome="voltar" />
        </button>
        <div>
          <p>Consignações</p>
          <h2 tabIndex={-1} data-titulo-tela>
            #{consignacao.id}
          </h2>
        </div>
        {consignacao.itens.length > 0 && !contando && (
          <div className="lm-detalhe-acoes">
            <InfoTip
              nome="Preço da transferência"
              texto="A pré-conta usa o preço do dia em que os livros saíram do depósito. Se o catálogo mudar depois, o documento da entrega continua igual."
            />
            <button type="button" className="lm-botao" onClick={() => setPreConta(true)}>
              <Icone nome="impressora" tamanho={16} />
              Imprimir Pré-conta
            </button>
          </div>
        )}
      </div>

      <div className="lm-bloco lm-bloco--folga">
        <h3>Detalhes</h3>
        <dl className="lm-detalhes">
          <div>
            <dt>Stand</dt>
            <dd>{stand?.nome}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <SeloConsignacao status={consignacao.status} />
            </dd>
          </div>
          <div>
            <dt>Criação</dt>
            <dd>{formatarData(consignacao.criada)}</dd>
          </div>
          <div>
            <dt>Retorno esperado</dt>
            <dd>{formatarData(consignacao.retorno)}</dd>
          </div>
          {consignacao.acerto && (
            <div>
              <dt>Data acerto</dt>
              <dd>{formatarData(consignacao.acerto.data)}</dd>
            </div>
          )}
        </dl>
      </div>

      {contando ? (
        <Conferencia state={state} dispatch={dispatch} consignacao={consignacao} />
      ) : (
        <div className="lm-bloco lm-bloco--tabela">
          <div className="lm-bloco-topo">
            <h3>Itens</h3>
            {aguardaRetorno &&
              (stand?.status === 'CLOSED' ? (
                <button
                  type="button"
                  className="lm-botao lm-botao--cheio"
                  onClick={() => dispatch({ type: 'iniciarConferencia', id })}
                >
                  <Icone nome="conferir" tamanho={16} />
                  Iniciar conferência
                </button>
              ) : (
                <p>
                  Para conferir o retorno, encerre o stand em{' '}
                  <button
                    type="button"
                    className="lm-link"
                    onClick={() => dispatch({ type: 'navegar', tela: { nome: 'stands' } })}
                  >
                    Stands
                  </button>
                  .
                </p>
              ))}
          </div>
          <table className="lm-tabela lm-tabela--itens" aria-label="Itens da consignação">
            <thead>
              <tr>
                <th scope="col">Produto</th>
                {['Enviado', 'Devolvido', 'Vendido', 'Saldo', 'Ações'].map((coluna) => (
                  <th key={coluna} scope="col" className="lm-direita">
                    {coluna}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {consignacao.itens.length === 0 && (
                <tr>
                  <td colSpan={6} className="lm-vazio-curto">
                    Nenhum item
                  </td>
                </tr>
              )}
              {consignacao.itens.map((item) => {
                const titulo = acharLivro(state, item.livroId)?.titulo ?? '';
                const editavel = itemEditavel(consignacao, item) && !consignacao.recebimento;
                const motivo =
                  consignacao.status === 'OPEN'
                    ? 'Já teve venda ou devolução, não é mais possível editar'
                    : 'Consignação não está mais aberta';
                return (
                  <tr key={item.livroId}>
                    <td>
                      <span className="lm-com-icone">
                        <span className="lm-quadro lm-quadro--menor">
                          <Icone nome="pacote" tamanho={14} />
                        </span>
                        {titulo}
                      </span>
                    </td>
                    <td data-rotulo="Enviado">{item.enviado}</td>
                    <td data-rotulo="Devolvido">{item.devolvido}</td>
                    <td data-rotulo="Vendido">{item.vendido}</td>
                    <td data-rotulo="Saldo">
                      <b>{saldoDoItem(item)}</b>
                    </td>
                    <td>
                      <span className="lm-acoes">
                        {(['corrigir', 'remover'] as const).map((tipo) => (
                          <button
                            key={tipo}
                            type="button"
                            className={`lm-so-icone lm-so-icone--${tipo}`}
                            disabled={!editavel}
                            title={
                              editavel
                                ? tipo === 'corrigir'
                                  ? 'Corrigir quantidade'
                                  : 'Remover item'
                                : motivo
                            }
                            aria-label={`${tipo === 'corrigir' ? 'Corrigir quantidade de' : 'Remover'} ${titulo}`}
                            onClick={() => setMudanca({ tipo, livroId: item.livroId })}
                          >
                            <Icone nome={tipo === 'corrigir' ? 'lapis' : 'lixeira'} tamanho={15} />
                          </button>
                        ))}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {consignacao.recebimento && (
        <CartaoAcerto state={state} dispatch={dispatch} consignacao={consignacao} />
      )}
      {preConta && (
        <PreConta state={state} consignacao={consignacao} onFechar={() => setPreConta(false)} />
      )}
      {mudanca && (
        <MudarItem
          {...mudanca}
          state={state}
          dispatch={dispatch}
          consignacao={consignacao}
          onFechar={() => setMudanca(null)}
        />
      )}
    </>
  );
}
