import { useId, useRef, useState, type FocusEvent } from 'react';
import {
  acharLivro,
  erroNaTransferencia,
  estoqueDoStand,
  type ItemTransferencia,
  type Stand,
  type StatusStand,
} from './domain';
import { HOJE } from './fixtures';
import {
  Dialogo,
  Erro,
  formatarData,
  Icone,
  plural,
  SeloStand,
  Titulo,
  type TelaProps,
} from './ui';

const FILTROS: readonly (readonly [StatusStand | '', string])[] = [
  ['', 'Todos'],
  ['OPEN', 'Aberto'],
  ['OPERATING', 'Em operação'],
  ['CLOSED', 'Fechado'],
  ['SETTLED', 'Acertado'],
];

const semAcento = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

function Abastecer({
  state,
  dispatch,
  stand,
  onFechar,
}: TelaProps & { stand: Stand; onFechar: () => void }) {
  const id = useId();
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState(false);
  const [itens, setItens] = useState<readonly ItemTransferencia[]>([]);
  const [retorno, setRetorno] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const campo = useRef<HTMLInputElement>(null);
  const noStand = estoqueDoStand(state, stand.id).filter(({ quantidade }) => quantidade > 0);
  const achados = state.livros.filter((livro) =>
    semAcento(livro.titulo).includes(semAcento(busca)),
  );

  const escolher = (livroId: string) => {
    if (!itens.some((item) => item.livroId === livroId)) {
      setItens([...itens, { livroId, quantidade: 1 }]);
    }
    setBusca('');
    setAberta(false);
    setErro(null);
    campo.current?.blur();
  };
  const confirmar = () => {
    const problema = erroNaTransferencia(state, itens, retorno);
    if (problema) {
      setErro(problema);
      return;
    }
    dispatch({ type: 'transferir', standId: stand.id, itens, retorno });
    onFechar();
  };
  const sairDaBusca = (event: FocusEvent) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setAberta(false);
  };

  return (
    <Dialogo
      largura="larga"
      rotulo={`Abastecer ${stand.nome}`}
      titulo={
        <>
          <Icone nome="pacote" tamanho={20} />
          Abastecer: {stand.nome}
        </>
      }
      onFechar={onFechar}
      rodape={
        <>
          <button type="button" className="lm-botao lm-botao--texto" onClick={onFechar}>
            Cancelar
          </button>
          <button type="button" className="lm-botao lm-botao--cheio" onClick={confirmar}>
            Confirmar Transferência
          </button>
        </>
      }
    >
      {erro && <Erro>{erro}</Erro>}
      {noStand.length > 0 && (
        <div>
          <h4 className="lm-rotulo">Estoque atual do stand</h4>
          <ul className="lm-estoque">
            {noStand.map(({ livro, quantidade }) => (
              <li key={livro.id}>
                <span>{livro.titulo}</span>
                <span>{quantidade} un.</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div onBlur={sairDaBusca}>
        <label className="lm-rotulo" htmlFor={`${id}-busca`}>
          Buscar produto avulso
        </label>
        <input
          ref={campo}
          id={`${id}-busca`}
          className="lm-campo"
          type="text"
          autoComplete="off"
          placeholder="Digite o nome do produto..."
          value={busca}
          onFocus={() => setAberta(true)}
          onChange={(event) => {
            setBusca(event.target.value);
            setAberta(true);
          }}
        />
        {aberta && (
          <ul className="lm-achados" aria-label="Produtos encontrados">
            {achados.map((livro) => (
              <li key={livro.id}>
                <button type="button" onClick={() => escolher(livro.id)}>
                  <b>{livro.titulo}</b> <span>ISBN {livro.isbn}</span>
                </button>
              </li>
            ))}
            {achados.length === 0 && <li className="lm-vazio-curto">Nenhum produto encontrado</li>}
          </ul>
        )}
      </div>
      {itens.length > 0 && (
        <div>
          <h4 className="lm-rotulo">Produtos para transferência ({itens.length})</h4>
          <ul className="lm-transferencia">
            {itens.map(({ livroId, quantidade }) => {
              const livro = acharLivro(state, livroId);
              if (!livro) return null;
              const falta = quantidade > livro.deposito;
              return (
                <li key={livroId}>
                  <div>
                    <p>{livro.titulo}</p>
                    <p id={`${id}-${livroId}`}>Disponível no depósito: {livro.deposito}</p>
                  </div>
                  <input
                    className="lm-campo"
                    type="number"
                    min={1}
                    inputMode="numeric"
                    aria-label={`Quantidade de ${livro.titulo}`}
                    aria-describedby={`${id}-${livroId}`}
                    aria-invalid={falta}
                    value={quantidade || ''}
                    onChange={(event) => {
                      setErro(null);
                      setItens(
                        itens.map((item) =>
                          item.livroId === livroId
                            ? { livroId, quantidade: Number(event.target.value) }
                            : item,
                        ),
                      );
                    }}
                  />
                  <button
                    type="button"
                    className="lm-so-icone"
                    aria-label={`Tirar ${livro.titulo} da lista`}
                    onClick={() => setItens(itens.filter((item) => item.livroId !== livroId))}
                  >
                    <Icone nome="fechar" tamanho={16} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <div>
        <label className="lm-rotulo" htmlFor={`${id}-retorno`}>
          <Icone nome="agenda" tamanho={14} />
          Data prevista de devolução
        </label>
        <input
          id={`${id}-retorno`}
          className="lm-campo lm-campo--data"
          type="date"
          min={HOJE}
          value={retorno}
          onChange={(event) => {
            setRetorno(event.target.value);
            setErro(null);
          }}
        />
      </div>
    </Dialogo>
  );
}

type Janela = { tipo: 'abastecer' | 'ativar' | 'encerrar'; stand: Stand };

export function Stands({ state, dispatch }: TelaProps) {
  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState<StatusStand | ''>('');
  const [janela, setJanela] = useState<Janela | null>(null);
  const visiveis = state.stands.filter(
    (stand) =>
      semAcento(stand.nome).includes(semAcento(busca)) && (!status || stand.status === status),
  );
  const fechar = () => setJanela(null);

  return (
    <>
      <Titulo sub={plural(visiveis.length, 'stand encontrado', 'stands encontrados')}>
        Stands
      </Titulo>

      <div className="lm-bloco lm-filtros">
        <div className="lm-busca">
          <Icone nome="lupa" />
          <input
            className="lm-campo"
            type="search"
            placeholder="Buscar por nome..."
            aria-label="Buscar stand por nome"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
          />
        </div>
        <div className="lm-pilulas" role="group" aria-label="Filtrar por status">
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
            <p>Nenhum stand encontrado</p>
            <button
              type="button"
              className="lm-link"
              onClick={() => {
                setBusca('');
                setStatus('');
              }}
            >
              Limpar filtros
            </button>
          </div>
        ) : (
          <table className="lm-tabela" aria-label="Stands">
            <thead>
              <tr>
                <th scope="col">Nome do Stand</th>
                <th scope="col">Igreja</th>
                <th scope="col">Status</th>
                <th scope="col">Data de Início</th>
                <th scope="col">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visiveis.map((stand) => (
                <tr key={stand.id}>
                  <td>
                    <span className="lm-com-icone">
                      <span className="lm-quadro">
                        <Icone nome="stand" />
                      </span>
                      <b>{stand.nome}</b>
                    </span>
                  </td>
                  <td data-rotulo="Igreja">{stand.igreja}</td>
                  <td data-rotulo="Status">
                    <SeloStand status={stand.status} />
                  </td>
                  <td data-rotulo="Início">{formatarData(stand.inicio)}</td>
                  <td>
                    <span className="lm-acoes">
                      {stand.status === 'OPEN' && (
                        <button
                          type="button"
                          className="lm-acao lm-acao--azul"
                          aria-label={`Ativar ${stand.nome}`}
                          onClick={() => setJanela({ tipo: 'ativar', stand })}
                        >
                          <Icone nome="ativar" tamanho={14} />
                          Ativar
                        </button>
                      )}
                      {stand.status === 'OPERATING' && (
                        <>
                          <button
                            type="button"
                            className="lm-acao"
                            aria-label={`Encerrar ${stand.nome}`}
                            onClick={() => setJanela({ tipo: 'encerrar', stand })}
                          >
                            <Icone nome="encerrar" tamanho={14} />
                            Encerrar
                          </button>
                          <button
                            type="button"
                            className="lm-acao lm-acao--roxo"
                            aria-label={`Abastecer ${stand.nome}`}
                            onClick={() => setJanela({ tipo: 'abastecer', stand })}
                          >
                            <Icone nome="pacote" tamanho={14} />
                            Abastecer
                          </button>
                        </>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {janela?.tipo === 'abastecer' && (
        <Abastecer state={state} dispatch={dispatch} stand={janela.stand} onFechar={fechar} />
      )}
      {janela && janela.tipo !== 'abastecer' && (
        <Dialogo
          rotulo={`Confirmar ${janela.tipo} o stand`}
          titulo={janela.tipo === 'ativar' ? 'Ativar stand' : 'Encerrar stand'}
          onFechar={fechar}
          rodape={
            <>
              <button type="button" className="lm-botao lm-botao--texto" onClick={fechar}>
                Cancelar
              </button>
              <button
                type="button"
                className="lm-botao lm-botao--cheio"
                onClick={() => {
                  dispatch({
                    type: 'mudarStatusStand',
                    standId: janela.stand.id,
                    status: janela.tipo === 'ativar' ? 'OPERATING' : 'CLOSED',
                  });
                  fechar();
                }}
              >
                Confirmar
              </button>
            </>
          }
        >
          <p>
            Confirmar {janela.tipo} o stand &ldquo;{janela.stand.nome}&rdquo;? Esta ação não pode
            ser desfeita.
          </p>
        </Dialogo>
      )}
    </>
  );
}
