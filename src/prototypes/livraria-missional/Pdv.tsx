import { useId, useState } from 'react';
import { formatBRL } from '../../lib/money';
import { acharLivro, estoqueDoStand, totalDoCarrinho } from './domain';
import { Dialogo, Icone, Titulo, type TelaProps } from './ui';

const PAGAMENTOS = ['Dinheiro', 'Pix', 'Débito', 'Crédito'] as const;
type Pagamento = (typeof PAGAMENTOS)[number];

/** "100", "100,5" ou "100,50" em centavos; `null` se não for um valor. */
const lerValor = (texto: string): number | null => {
  const partes = /^(\d{1,6})(?:[.,](\d{1,2}))?$/.exec(texto.trim());
  return partes ? Number(partes[1]) * 100 + Number((partes[2] ?? '').padEnd(2, '0')) : null;
};

interface Venda {
  total: number;
  pagamento: Pagamento;
  troco: number | null;
}

function Finalizar({ state, dispatch, onFechar }: TelaProps & { onFechar: () => void }) {
  const id = useId();
  const [pagamento, setPagamento] = useState<Pagamento | null>(null);
  const [recebido, setRecebido] = useState('');
  const [venda, setVenda] = useState<Venda | null>(null);
  const total = totalDoCarrinho(state);
  const valor = lerValor(recebido);
  const emDinheiro = pagamento === 'Dinheiro';
  const troco = emDinheiro && valor !== null && valor >= total ? valor - total : null;
  const pode = pagamento !== null && (!emDinheiro || troco !== null);

  if (venda) {
    return (
      <Dialogo
        key="confirmada"
        rotulo="Venda Confirmada"
        titulo="Venda Confirmada"
        onFechar={onFechar}
      >
        <div className="lm-confirmada">
          <Icone nome="certo" tamanho={48} />
          <dl className="lm-conta">
            <div>
              <dt>Pagamento</dt>
              <dd>{venda.pagamento}</dd>
            </div>
            {venda.troco !== null && (
              <div>
                <dt>Troco</dt>
                <dd>{formatBRL(venda.troco)}</dd>
              </div>
            )}
            <div>
              <dt>Total</dt>
              <dd>{formatBRL(venda.total)}</dd>
            </div>
          </dl>
          <button type="button" className="lm-botao lm-botao--cheio" onClick={onFechar}>
            Nova venda
          </button>
        </div>
      </Dialogo>
    );
  }

  return (
    <Dialogo
      rotulo="Finalizar Venda"
      titulo="Finalizar Venda"
      onFechar={onFechar}
      rodape={
        <>
          <button type="button" className="lm-botao lm-botao--texto" onClick={onFechar}>
            Cancelar
          </button>
          <button
            type="button"
            className="lm-botao lm-botao--cheio"
            disabled={!pode}
            onClick={() => {
              if (!pagamento) return;
              setVenda({ total, pagamento, troco });
              dispatch({ type: 'vender' });
            }}
          >
            Confirmar venda
          </button>
        </>
      }
    >
      <div>
        <h4 className="lm-rotulo">Resumo da Venda</h4>
        <dl className="lm-conta">
          {state.carrinho.itens.map(({ livroId, quantidade }) => {
            const livro = acharLivro(state, livroId);
            return (
              <div key={livroId}>
                <dt>
                  {livro?.titulo} <small>{quantidade}x</small>
                </dt>
                <dd>{formatBRL((livro?.preco ?? 0) * quantidade)}</dd>
              </div>
            );
          })}
          <div>
            <dt>Total</dt>
            <dd>{formatBRL(total)}</dd>
          </div>
        </dl>
      </div>
      <div>
        <h4 className="lm-rotulo">Forma de pagamento</h4>
        <div className="lm-pagamentos" role="group" aria-label="Forma de pagamento">
          {PAGAMENTOS.map((opcao) => (
            <button
              key={opcao}
              type="button"
              aria-pressed={pagamento === opcao}
              onClick={() => setPagamento(opcao)}
            >
              {opcao}
            </button>
          ))}
        </div>
      </div>
      {emDinheiro && (
        <div>
          <label className="lm-rotulo" htmlFor={`${id}-recebido`}>
            Valor recebido (R$)
          </label>
          <input
            id={`${id}-recebido`}
            className="lm-campo"
            type="text"
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            aria-describedby={`${id}-troco`}
            value={recebido}
            onChange={(event) => setRecebido(event.target.value)}
          />
          <p className="lm-ajuda" id={`${id}-troco`} role="status">
            {troco !== null
              ? `Troco: ${formatBRL(troco)}`
              : recebido
                ? 'Valor recebido insuficiente'
                : 'Informe quanto o cliente entregou'}
          </p>
        </div>
      )}
    </Dialogo>
  );
}

export function Pdv({ state, dispatch }: TelaProps) {
  const [busca, setBusca] = useState('');
  const [finalizando, setFinalizando] = useState(false);
  const [trocaPara, setTrocaPara] = useState<string | null>(null);
  const { standId, itens } = state.carrinho;
  const operando = state.stands.filter((stand) => stand.status === 'OPERATING');
  const estoque = estoqueDoStand(state, standId);
  const termo = busca.trim().toLowerCase();
  const visiveis = estoque.filter(({ livro }) =>
    `${livro.titulo} ${livro.autor} ${livro.isbn}`.toLowerCase().includes(termo),
  );
  const mudar = (livroId: string, quantidade: number) =>
    dispatch({ type: 'mudarCarrinho', livroId, quantidade });
  const trocar = (novo: string) => dispatch({ type: 'trocarStandDoCarrinho', standId: novo });

  return (
    <>
      <div className="lm-linha-titulo">
        <Titulo sub="Ponto de venda">PDV / Caixa</Titulo>
        <div className="lm-escolha-stand">
          <Icone nome="stand" />
          <select
            className="lm-campo"
            aria-label="Stand da venda"
            value={standId}
            onChange={(event) =>
              itens.length > 0 ? setTrocaPara(event.target.value) : trocar(event.target.value)
            }
          >
            {operando.length === 0 && <option value="">Nenhum stand em operação</option>}
            {operando.map((stand) => (
              <option key={stand.id} value={stand.id}>
                {stand.nome}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="lm-pdv">
        <div className="lm-bloco">
          <div className="lm-busca lm-busca--cheia">
            <Icone nome="lupa" />
            <input
              className="lm-campo"
              type="search"
              placeholder="Buscar produto por título, autor ou ISBN..."
              aria-label="Buscar produto por título, autor ou ISBN"
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
            />
          </div>
          {visiveis.length === 0 ? (
            <p className="lm-vazio-curto">
              {busca ? 'Nenhum produto encontrado' : 'Nenhum produto disponível neste stand'}
            </p>
          ) : (
            <ul className="lm-produtos">
              {visiveis.map(({ livro, quantidade }) => {
                const noCarrinho = itens.find((item) => item.livroId === livro.id)?.quantidade ?? 0;
                return (
                  <li key={livro.id}>
                    <button
                      type="button"
                      disabled={quantidade === 0}
                      onClick={() => mudar(livro.id, noCarrinho + 1)}
                    >
                      <span className="lm-quadro">
                        <Icone nome="pacote" />
                      </span>
                      <span className="lm-produto-nome">
                        <b>{livro.titulo}</b>
                        <small>{livro.autor}</small>
                      </span>
                      <span className="lm-produto-preco">
                        <b>{formatBRL(livro.preco)}</b>
                        <small>{quantidade > 0 ? `Estoque: ${quantidade}` : 'Sem estoque'}</small>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <section className="lm-bloco lm-carrinho" aria-label="Carrinho">
          <div className="lm-carrinho-topo">
            <h3>
              <Icone nome="carrinho" tamanho={20} />
              Carrinho
            </h3>
            {itens.length > 0 && (
              <button
                type="button"
                className="lm-link lm-link--neutro"
                onClick={() => dispatch({ type: 'limparCarrinho' })}
              >
                Limpar
              </button>
            )}
          </div>
          {itens.length === 0 ? (
            <div className="lm-vazio lm-vazio--menor">
              <Icone nome="carrinho" tamanho={32} />
              <p>Adicione produtos para iniciar uma venda</p>
            </div>
          ) : (
            <>
              <ul className="lm-carrinho-itens">
                {itens.map(({ livroId, quantidade }) => {
                  const linha = estoque.find(({ livro }) => livro.id === livroId);
                  if (!linha) return null;
                  const { livro, quantidade: disponivel } = linha;
                  return (
                    <li key={livroId}>
                      <p>
                        <b>{livro.titulo}</b>
                        <small>
                          {formatBRL(livro.preco)} un. ({disponivel} no stand)
                        </small>
                      </p>
                      <div>
                        <span className="lm-passos">
                          <button
                            type="button"
                            aria-label={`Menos um de ${livro.titulo}`}
                            onClick={() => mudar(livroId, quantidade - 1)}
                          >
                            <Icone nome="menos" tamanho={14} />
                          </button>
                          <span>{quantidade}</span>
                          <button
                            type="button"
                            aria-label={`Mais um de ${livro.titulo}`}
                            disabled={quantidade >= disponivel}
                            onClick={() => mudar(livroId, quantidade + 1)}
                          >
                            <Icone nome="mais" tamanho={14} />
                          </button>
                        </span>
                        <b>{formatBRL(livro.preco * quantidade)}</b>
                        <button
                          type="button"
                          className="lm-so-icone"
                          aria-label={`Remover ${livro.titulo}`}
                          onClick={() => mudar(livroId, 0)}
                        >
                          <Icone nome="lixeira" tamanho={14} />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <p className="lm-subtotal">
                <span>Subtotal</span>
                <b>{formatBRL(totalDoCarrinho(state))}</b>
              </p>
              <button
                type="button"
                className="lm-botao lm-botao--cheio lm-botao--largo"
                onClick={() => setFinalizando(true)}
              >
                Finalizar venda
              </button>
            </>
          )}
        </section>
      </div>

      {finalizando && (
        <Finalizar state={state} dispatch={dispatch} onFechar={() => setFinalizando(false)} />
      )}
      {trocaPara !== null && (
        <Dialogo
          rotulo="Trocar de stand?"
          titulo="Trocar de stand?"
          onFechar={() => setTrocaPara(null)}
          rodape={
            <>
              <button
                type="button"
                className="lm-botao lm-botao--texto"
                onClick={() => setTrocaPara(null)}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="lm-botao lm-botao--cheio"
                onClick={() => {
                  trocar(trocaPara);
                  setTrocaPara(null);
                }}
              >
                Trocar e limpar
              </button>
            </>
          }
        >
          <p>
            Alterar o stand irá limpar o carrinho atual ({itens.length}{' '}
            {itens.length === 1 ? 'item' : 'itens'}).
          </p>
        </Dialogo>
      )}
    </>
  );
}
