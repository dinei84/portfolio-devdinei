import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type RefObject,
} from 'react';
import { InfoTip } from '../../components/InfoTip';
import { formatBRL } from '../../lib/money';
import {
  categoriaDe,
  comandaAtiva,
  contar,
  nomeDe,
  produtoDe,
  produtosVisiveis,
  tempoDe,
  totalDe,
  type Acao,
  type Comanda,
  type Estado,
} from './domain';
import { CATEGORIAS } from './fixtures';
import { Icone } from './icons';

interface Props {
  estado: Estado;
  dispatch: Dispatch<Acao>;
}

/** Matiz estável por categoria: a mesma conta do app. */
const matiz = (posicao: number) => ({ '--h': (posicao * 37 + 15) % 360 }) as CSSProperties;

const novaComanda: Acao = { type: 'ui', mudar: { dialogo: { nome: 'nova' } } };

export function TelaPdv({
  estado,
  dispatch,
  buscaRef,
}: Props & { buscaRef: RefObject<HTMLInputElement | null> }) {
  if (!estado.caixa || estado.comandas.length === 0) {
    const fechado = !estado.caixa;
    return (
      <div className="dp-vazio">
        <Icone nome={fechado ? 'cadeado' : 'carrinho'} size={40} />
        <h2>{fechado ? 'Caixa fechado' : 'Bem-vindo ao PDV'}</h2>
        <p>
          {fechado
            ? 'Abra o caixa para iniciar as operações'
            : 'Crie uma nova comanda para começar'}
        </p>
        <button
          type="button"
          className="dp-btn dp-btn--primario"
          onClick={() =>
            dispatch(
              fechado ? { type: 'ui', mudar: { dialogo: { nome: 'abrir-caixa' } } } : novaComanda,
            )
          }
        >
          {fechado ? 'Abrir caixa' : '+ Nova comanda'}
        </button>
      </div>
    );
  }

  return (
    <div className="dp-pdv">
      <h2 className="dp-oculto">PDV</h2>
      <Catalogo estado={estado} dispatch={dispatch} buscaRef={buscaRef} />
      <section className="dp-painel" aria-label="Comanda">
        <Abas estado={estado} dispatch={dispatch} />
        <Painel comanda={comandaAtiva(estado)} dispatch={dispatch} />
      </section>
    </div>
  );
}

function Catalogo({
  estado,
  dispatch,
  buscaRef,
}: Props & { buscaRef: RefObject<HTMLInputElement | null> }) {
  const { busca, categoria, produtos } = estado;
  const visiveis = produtosVisiveis(estado);
  const ui = (mudar: Partial<Estado>) => dispatch({ type: 'ui', mudar });

  return (
    <section className="dp-catalogo" aria-label="Catálogo">
      <div className="dp-busca">
        <Icone nome="busca" size={20} />
        <input
          ref={buscaRef}
          type="text"
          aria-label="Buscar produto"
          placeholder="Buscar produto..."
          autoComplete="off"
          value={busca}
          onChange={(event) => ui({ busca: event.target.value })}
        />
        {busca && (
          <button
            type="button"
            aria-label="Limpar busca"
            onClick={() => {
              ui({ busca: '' });
              buscaRef.current?.focus();
            }}
          >
            <Icone nome="fechar" />
          </button>
        )}
        <button
          type="button"
          className="dp-busca-nova"
          aria-label="Nova comanda"
          onClick={() => dispatch(novaComanda)}
        >
          <Icone nome="mais" size={20} />
        </button>
      </div>
      <div className="dp-categorias" role="group" aria-label="Categorias">
        <button
          type="button"
          className="dp-chip dp-chip--todas"
          aria-pressed={!categoria}
          onClick={() => ui({ categoria: null })}
        >
          Todas ({produtos.length})
        </button>
        {CATEGORIAS.map(({ id, nome, posicao }) => (
          <button
            key={id}
            type="button"
            className="dp-chip dp-chip--categoria"
            style={matiz(posicao)}
            aria-pressed={categoria === id}
            onClick={() => ui({ categoria: categoria === id ? null : id })}
          >
            {nome} ({produtos.filter((produto) => produto.categoria === id).length})
          </button>
        ))}
      </div>
      {visiveis.length === 0 ? (
        <p className="dp-sem-produto">Nenhum produto encontrado</p>
      ) : (
        <ul className="dp-grade">
          {visiveis.map((produto) => {
            const grupo = categoriaDe(produto.categoria);
            return (
              <li key={produto.id} className="dp-produto" style={matiz(grupo.posicao)}>
                <div className="dp-produto-topo">
                  <Icone nome={grupo.icone} size={18} />
                  <span>{grupo.nome}</span>
                  {produto.estoque <= 12 && (
                    <span className="dp-estoque">{produto.estoque} un</span>
                  )}
                </div>
                <div className="dp-produto-corpo">
                  <p>{produto.nome}</p>
                  <strong className="dp-num">{formatBRL(produto.preco)}</strong>
                  <button
                    type="button"
                    aria-label={`Adicionar ${produto.nome}, ${formatBRL(produto.preco)}`}
                    onClick={() => dispatch({ type: 'adicionar', produto: produto.id })}
                  >
                    +
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="dp-rodape">
        <p className="dp-atalhos">
          {[
            ['/', 'Buscar'],
            ['N', 'Nova comanda'],
            ['F8', 'Pagamento'],
            ['Esc', 'Limpar'],
          ].map(([tecla, rotulo]) => (
            <span key={tecla}>
              <kbd>{tecla}</kbd>
              {rotulo}
            </span>
          ))}
        </p>
        <span className="dp-num" role="status">
          {contar(visiveis.length, 'produto', 'produtos')}
        </span>
      </div>
    </section>
  );
}

const PASSO = 200;

/** Abas das comandas abertas; as setas só aparecem quando há mais abas para o lado. */
export function Abas({ estado, dispatch }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [sobra, setSobra] = useState({ esquerda: false, direita: false });

  const medir = () => {
    const el = ref.current;
    if (!el) return;
    const esquerda = el.scrollLeft > 2;
    const direita = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setSobra((antes) =>
      antes.esquerda === esquerda && antes.direita === direita ? antes : { esquerda, direita },
    );
  };

  useEffect(() => {
    medir();
    window.addEventListener('resize', medir);
    return () => window.removeEventListener('resize', medir);
  }, [estado.comandas]);

  // A comanda escolhida em outra tela pode estar fora da parte visível das abas.
  useEffect(() => {
    const el = ref.current;
    const aba = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!el || !aba) return;
    const fim = aba.offsetLeft + aba.offsetWidth;
    if (aba.offsetLeft < el.scrollLeft) el.scrollLeft = aba.offsetLeft - 32;
    else if (fim > el.scrollLeft + el.clientWidth) el.scrollLeft = fim - el.clientWidth + 32;
  }, [estado.ativa]);

  return (
    <div className="dp-abas">
      <div ref={ref} onScroll={medir} role="group" aria-label="Comandas abertas">
        {estado.comandas.map((comanda) => (
          <button
            key={comanda.id}
            type="button"
            aria-pressed={comanda.id === estado.ativa}
            onClick={() => dispatch({ type: 'selecionar', comanda: comanda.id })}
          >
            <span className="dp-aba-nome">
              <span>{nomeDe(comanda)}</span>
              {comanda.minutos > 60 && <i aria-label="aberta há mais de 1 hora" role="img" />}
            </span>
            <span className="dp-aba-total">
              <span className="dp-num">{formatBRL(totalDe(comanda))}</span>
              {` · ${contar(comanda.itens.length, 'item', 'itens')}`}
            </span>
          </button>
        ))}
        <button type="button" className="dp-aba-nova" onClick={() => dispatch(novaComanda)}>
          <Icone nome="mais" />
          Nova
        </button>
      </div>
      {(['esquerda', 'direita'] as const).map(
        (lado) =>
          sobra[lado] && (
            <button
              key={lado}
              type="button"
              className="dp-seta"
              data-lado={lado}
              aria-label={`Rolar abas para a ${lado}`}
              onClick={() => ref.current?.scrollBy({ left: lado === 'direita' ? PASSO : -PASSO })}
            >
              <Icone nome={lado} size={14} />
            </button>
          ),
      )}
    </div>
  );
}

function Painel({ comanda, dispatch }: { comanda: Comanda | null; dispatch: Dispatch<Acao> }) {
  if (!comanda) {
    return (
      <div className="dp-vazio dp-vazio--painel">
        <Icone nome="carrinho" size={32} />
        <p>Nenhuma comanda selecionada</p>
        <button
          type="button"
          className="dp-btn dp-btn--primario"
          onClick={() => dispatch(novaComanda)}
        >
          Nova comanda
        </button>
      </div>
    );
  }

  const total = totalDe(comanda);
  const vazia = comanda.itens.length === 0;

  return (
    <>
      <header className="dp-painel-topo">
        <p className="dp-rotulo">Comanda ativa</p>
        <div>
          <h3>{nomeDe(comanda)}</h3>
          <span className="dp-selo">
            <i />
            Aberta
          </span>
          <InfoTip
            nome="Comanda"
            texto="No sistema real, cada comanda tem um número de versão. Se dois operadores mexem na mesma, o app recarrega e tenta de novo, sem apagar o lançamento do outro."
          />
          <button
            type="button"
            className="dp-lixeira"
            aria-label="Cancelar comanda"
            title="Cancelar comanda"
            onClick={() =>
              dispatch({
                type: 'ui',
                mudar: { dialogo: { nome: 'cancelar', comanda: comanda.id } },
              })
            }
          >
            <Icone nome="lixeira" />
          </button>
        </div>
        <p className="dp-tempo">
          <Icone nome="relogio" size={12} />
          {tempoDe(comanda.minutos)}
        </p>
      </header>
      {vazia ? (
        <div className="dp-vazio dp-vazio--itens">
          <Icone nome="carrinho" size={24} />
          <p>Comanda vazia</p>
          <small>Toque em um produto para adicionar</small>
        </div>
      ) : (
        <ul className="dp-itens">
          {comanda.itens.map(({ produto, quantidade, preco }) => {
            const { nome } = produtoDe(produto);
            return (
              <li key={produto}>
                <div>
                  <p>{nome}</p>
                  <span className="dp-num">{formatBRL(preco)}</span>
                </div>
                <div className="dp-quantidade" role="group" aria-label={`Quantidade de ${nome}`}>
                  <button
                    type="button"
                    aria-label={`Diminuir ${nome}`}
                    disabled={quantidade === 1}
                    onClick={() => dispatch({ type: 'quantidade', produto, delta: -1 })}
                  >
                    <Icone nome="menos" size={14} />
                  </button>
                  <span className="dp-num">{quantidade}</span>
                  <button
                    type="button"
                    aria-label={`Aumentar ${nome}`}
                    onClick={() => dispatch({ type: 'quantidade', produto, delta: 1 })}
                  >
                    <Icone nome="mais" size={14} />
                  </button>
                </div>
                <strong className="dp-num">{formatBRL(preco * quantidade)}</strong>
                <button
                  type="button"
                  className="dp-tirar"
                  aria-label={`Remover ${nome}`}
                  onClick={() => dispatch({ type: 'remover', produto })}
                >
                  <Icone nome="fechar" size={14} />
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <footer className="dp-totais">
        <p>
          Subtotal <span className="dp-num">{formatBRL(total)}</span>
        </p>
        <p>
          Total <strong className="dp-num">{formatBRL(total)}</strong>
        </p>
        <button
          type="button"
          className="dp-btn dp-btn--primario"
          disabled={vazia}
          onClick={() => dispatch({ type: 'ui', mudar: { dialogo: { nome: 'pagar' } } })}
        >
          Fechar comanda
        </button>
      </footer>
    </>
  );
}

/** Celular e tablet: a comanda ativa vira uma folha no rodapé, que abre ao toque. */
export function Folha({ estado, dispatch }: Props) {
  const comanda = comandaAtiva(estado);
  if (!comanda) return null;
  const unidades = comanda.itens.reduce((soma, item) => soma + item.quantidade, 0);

  return (
    <div className="dp-folha" data-aberta={estado.folhaAberta}>
      <button
        type="button"
        className="dp-folha-topo"
        aria-expanded={estado.folhaAberta}
        onClick={() => dispatch({ type: 'ui', mudar: { folhaAberta: !estado.folhaAberta } })}
      >
        <span>{nomeDe(comanda)}</span>
        <small>{contar(unidades, 'item', 'itens')}</small>
        <strong className="dp-num">{formatBRL(totalDe(comanda))}</strong>
        <Icone nome="baixo" size={18} />
      </button>
      {estado.folhaAberta && (
        <div className="dp-folha-corpo">
          <Painel comanda={comanda} dispatch={dispatch} />
        </div>
      )}
    </div>
  );
}
