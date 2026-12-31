import { useMemo, useState, type PointerEvent, type ReactNode } from 'react';
import { formatBRL, sumCents } from '../../lib/money';
import {
  acharStand,
  emAberto,
  estoqueBaixo,
  resumoDoPainel,
  type Consignacao,
  type LivrariaState,
} from './domain';
import { EMAIL_FICTICIO, PONTOS_DE_VENDA } from './fixtures';
import { Icone, plural, type TelaProps } from './ui';

type Periodo = 7 | 30 | 90;
type Ponto = (typeof PONTOS_DE_VENDA)[number];

const MESES = 'jan fev mar abr mai jun jul ago set out nov dez'.split(' ');
const diaCurto = (iso: string) => `${Number(iso.slice(8))} ${MESES[Number(iso.slice(5, 7)) - 1]}`;
const porcento = (n: number) => `${n.toFixed(1).replace('.', ',')}%`;

const receitaDe = (pontos: readonly Ponto[]) => sumCents(...pontos.map((ponto) => ponto.receita));
const pedidosDe = (pontos: readonly Ponto[]) =>
  pontos.reduce((total, ponto) => total + ponto.pedidos, 0);

function Kpi({
  rotulo,
  valor,
  delta,
  dica,
}: {
  rotulo: string;
  valor: string;
  delta?: number;
  dica?: string;
}) {
  return (
    <div className="lm-cartao lm-kpi">
      <h3>{rotulo}</h3>
      <p className="lm-kpi-valor">{valor}</p>
      {delta !== undefined && (
        <p className={delta >= 0 ? 'lm-sobe' : 'lm-desce'}>
          <span aria-hidden="true">{delta >= 0 ? '↑' : '↓'} </span>
          <span className="sr-only">{delta >= 0 ? 'Alta de ' : 'Queda de '}</span>
          {porcento(Math.abs(delta))}
        </p>
      )}
      {dica && <p className="lm-kpi-dica">{dica}</p>}
    </div>
  );
}

const LARGURA = 600;
const ALTURA = 100;

/** Curva monotônica, como o `type="monotone"` do gráfico original: não passa dos pontos. */
function curva(valores: readonly number[]): string {
  const passo = LARGURA / (valores.length - 1);
  const maximo = Math.max(...valores, 1);
  const y = valores.map((valor) => ALTURA - 3 - (valor / maximo) * (ALTURA - 8));
  const inclina = y.map((_, i) => {
    if (i === 0 || i === y.length - 1) return 0;
    const [antes, depois] = [y[i] - y[i - 1], y[i + 1] - y[i]];
    return antes * depois <= 0 ? 0 : (2 * antes * depois) / (antes + depois);
  });
  const n = (valor: number) => valor.toFixed(1);
  return y.reduce(
    (d, atual, i) =>
      i === 0
        ? `M0 ${n(atual)}`
        : `${d}C${n((i - 1) * passo + passo / 3)} ${n(y[i - 1] + inclina[i - 1] / 3)} ${n(i * passo - passo / 3)} ${n(atual - inclina[i] / 3)} ${n(i * passo)} ${n(atual)}`,
    '',
  );
}

function ReceitaPorDia({ pontos }: { pontos: readonly Ponto[] }) {
  const [foco, setFoco] = useState<number | null>(null);
  const total = receitaDe(pontos);
  const maior = pontos.reduce((melhor, ponto) => (ponto.receita > melhor.receita ? ponto : melhor));
  const linha = useMemo(() => curva(pontos.map((ponto) => ponto.receita)), [pontos]);
  const n = pontos.length;
  const marcas = [0, 0.25, 0.5, 0.75].map((parte) => n - 1 - Math.floor(n * parte)).concat(0);
  const apontar = (event: PointerEvent<HTMLDivElement>) => {
    const area = event.currentTarget.getBoundingClientRect();
    const parte = (event.clientX - area.left) / area.width;
    setFoco(Math.max(0, Math.min(n - 1, Math.round(parte * (n - 1)))));
  };
  const ponto = foco === null ? undefined : pontos[foco];
  const posicao = foco === null ? 0 : (foco / (n - 1)) * 100;

  return (
    <div className="lm-cartao">
      <div className="lm-cartao-topo">
        <h3>Receita por dia</h3>
        <span>Últimos {n} dias</span>
      </div>
      <dl className="lm-trio">
        {(
          [
            ['Total', total],
            ['Ticket médio', Math.round(total / pedidosDe(pontos))],
            ['Maior dia', maior.receita],
          ] as const
        ).map(([rotulo, valor]) => (
          <div key={rotulo}>
            <dt>{rotulo}</dt>
            <dd>{formatBRL(valor)}</dd>
          </div>
        ))}
      </dl>
      <div
        className="lm-grafico"
        role="img"
        aria-label={`Receita dos últimos ${n} dias. Maior dia: ${diaCurto(maior.data)}, ${formatBRL(maior.receita)}.`}
        onPointerMove={apontar}
        onPointerDown={apontar}
        onPointerLeave={() => setFoco(null)}
      >
        <svg viewBox={`0 0 ${LARGURA} ${ALTURA}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="lm-receita" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#a64b2a" stopOpacity="0.2" />
              <stop offset="95%" stopColor="#a64b2a" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d={`${linha}L${LARGURA} ${ALTURA}L0 ${ALTURA}Z`}
            fill="url(#lm-receita)"
            stroke="none"
          />
          <path
            d={linha}
            fill="none"
            stroke="#a64b2a"
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {ponto && (
          <>
            <span className="lm-cursor" style={{ left: `${posicao}%` }} />
            <div
              className="lm-dica"
              style={posicao > 50 ? { right: `${102 - posicao}%` } : { left: `${posicao + 2}%` }}
            >
              <strong>{diaCurto(ponto.data)}</strong>
              <span>
                Receita: <b>{formatBRL(ponto.receita)}</b>
              </span>
              <span>Pedidos: {ponto.pedidos}</span>
            </div>
          </>
        )}
      </div>
      <div className="lm-eixo" aria-hidden="true">
        {marcas.map((dias) => (
          <span key={dias}>{dias}d</span>
        ))}
      </div>
    </div>
  );
}

const SELO_PAINEL: Record<string, [string, string]> = {
  ABERTO: ['Aberto', 'suave'],
  OPERANDO: ['Operando', 'sucesso'],
  RETORNO: ['Retorno pendente', 'atencao'],
  ACERTADO: ['Acertado', 'fundo'],
  CANCELADO: ['Cancelado', 'fundo'],
};
const SeloPainel = ({ situacao }: { situacao: string }) => {
  const [rotulo, cor] = SELO_PAINEL[situacao];
  return <span className={`lm-selo lm-selo--mono lm-selo--${cor}`}>{rotulo}</span>;
};
const SITUACAO_STAND = { OPEN: 'ABERTO', OPERATING: 'OPERANDO', CLOSED: 'RETORNO' } as const;

function situacaoDe(state: LivrariaState, consignacao: Consignacao): string {
  if (consignacao.status === 'CLOSED') return 'ACERTADO';
  if (consignacao.status === 'CANCELLED') return 'CANCELADO';
  const status = acharStand(state, consignacao.standId)?.status;
  return status && status !== 'SETTLED' ? SITUACAO_STAND[status] : 'ABERTO';
}

const receitaDoStand = (state: LivrariaState, standId: string) =>
  sumCents(
    ...state.consignacoes
      .filter((opcao) => opcao.standId === standId && emAberto(opcao))
      .flatMap(({ itens }) => itens.map((item) => item.receita)),
  );

function StandsAtivos({ state }: { state: LivrariaState }) {
  const ativos = state.stands
    .filter(({ status }) => status !== 'SETTLED')
    .map((stand) => ({ ...stand, receita: receitaDoStand(state, stand.id) }))
    .sort((a, b) => b.receita - a.receita)
    .slice(0, 4);
  return (
    <div className="lm-cartao">
      <div className="lm-cartao-topo">
        <h3>Stands ativos</h3>
        <span>máx. 4</span>
      </div>
      <ul className="lm-lista-stands">
        {ativos.map(({ id, nome, igreja, status, receita }) => (
          <li key={id}>
            <div>
              <p>{nome}</p>
              <p>{igreja}</p>
            </div>
            <span>{formatBRL(receita)}</span>
            {status !== 'SETTLED' && <SeloPainel situacao={SITUACAO_STAND[status]} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CartaoTabela({
  titulo,
  nome,
  nota,
  colunas,
  children,
}: {
  nome: 'estoque' | 'consignacoes';
  titulo: string;
  nota: string;
  colunas: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="lm-cartao">
      <div className="lm-cartao-topo">
        <h3>{titulo}</h3>
        <span>{nota}</span>
      </div>
      <table className={`lm-mini lm-mini--${nome}`} aria-label={titulo}>
        <thead>
          <tr>
            {colunas.map((coluna) => (
              <th key={coluna} scope="col">
                {coluna}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Painel({ state }: TelaProps) {
  const [periodo, setPeriodo] = useState<Periodo>(30);
  const pontos = useMemo(
    () =>
      PONTOS_DE_VENDA.map((ponto, i) =>
        i === PONTOS_DE_VENDA.length - 1
          ? {
              ...ponto,
              receita: ponto.receita + state.vendasHoje.total,
              pedidos: ponto.pedidos + state.vendasHoje.pedidos,
            }
          : ponto,
      ),
    [state.vendasHoje],
  );
  const doPeriodo = useMemo(() => pontos.slice(-periodo), [pontos, periodo]);
  const [atual, anterior] = [pontos.slice(-30), pontos.slice(-60, -30)];
  const variacao = (medir: (lista: readonly Ponto[]) => number) =>
    ((medir(atual) - medir(anterior)) / medir(anterior)) * 100;
  const resumo = resumoDoPainel(state);
  const baixos = estoqueBaixo(state);

  return (
    <div className="lm-painel">
      <header className="lm-topbar">
        <div>
          <span>Painel</span>
          <h2 tabIndex={-1} data-titulo-tela>
            Visão geral
          </h2>
        </div>
        <div className="lm-topbar-direita">
          <div className="lm-segmentos" role="group" aria-label="Período do gráfico">
            {([7, 30, 90] as const).map((dias) => (
              <button
                key={dias}
                type="button"
                aria-pressed={periodo === dias}
                onClick={() => setPeriodo(dias)}
              >
                {dias} dias
              </button>
            ))}
          </div>
          <button type="button" className="lm-exportar" disabled title="Em breve">
            <Icone nome="baixar" tamanho={14} />
            Exportar
          </button>
          <span className="lm-usuario" title={EMAIL_FICTICIO}>
            <span className="lm-avatar" aria-hidden="true">
              A
            </span>
            Admin
          </span>
        </div>
      </header>

      <div className="lm-painel-corpo">
        <div className="lm-kpis">
          <Kpi
            rotulo="Receita / 30 dias"
            valor={formatBRL(receitaDe(atual))}
            delta={variacao(receitaDe)}
          />
          <Kpi rotulo="Pedidos" valor={String(pedidosDe(atual))} delta={variacao(pedidosDe)} />
          <Kpi
            rotulo="Stands ativos"
            valor={String(resumo.stands.total)}
            dica={`${resumo.stands.operando}\u00a0operando · ${resumo.stands.aberto}\u00a0aberto · ${resumo.stands.retorno}\u00a0retorno`}
          />
          <Kpi
            rotulo="Saldo em consignação"
            valor={formatBRL(resumo.saldo)}
            dica={`${plural(resumo.igrejas, 'igreja', 'igrejas')} · ${plural(resumo.exemplares, 'livro', 'livros')}`}
          />
        </div>
        <div className="lm-dupla lm-dupla--larga">
          <ReceitaPorDia pontos={doPeriodo} />
          <StandsAtivos state={state} />
        </div>
        <div className="lm-dupla">
          <CartaoTabela
            nome="estoque"
            titulo="Estoque baixo"
            nota={plural(baixos.length, 'item', 'itens')}
            colunas={['Livro', 'Atual', 'Mínimo', 'Sugerido']}
          >
            {baixos.slice(0, 5).map(({ livro, atual: total, sugerido }) => (
              <tr key={livro.id}>
                <td>
                  <b>{livro.titulo}</b>
                  <small>{livro.isbn}</small>
                </td>
                <td className="lm-num">{total}</td>
                <td className="lm-num">{livro.minimo}</td>
                <td className="lm-num lm-num--destaque">{sugerido}</td>
              </tr>
            ))}
          </CartaoTabela>
          <CartaoTabela
            nome="consignacoes"
            titulo="Consignações recentes"
            nota="últimas 5"
            colunas={['Protocolo', 'Igreja', 'Progresso', 'Status']}
          >
            {state.consignacoes.slice(0, 5).map((consignacao) => {
              const enviado = consignacao.itens.reduce((soma, item) => soma + item.enviado, 0);
              const vendido = consignacao.itens.reduce((soma, item) => soma + item.vendido, 0);
              const parte = enviado > 0 ? Math.round((vendido / enviado) * 100) : 0;
              return (
                <tr key={consignacao.id}>
                  <td className="lm-protocolo">{consignacao.protocolo}</td>
                  <td>
                    <b>{acharStand(state, consignacao.standId)?.igreja}</b>
                  </td>
                  <td>
                    <span className="lm-progresso">
                      <span>
                        <span style={{ width: `${parte}%` }} />
                      </span>
                      {porcento(parte)}
                    </span>
                  </td>
                  <td>
                    <SeloPainel situacao={situacaoDe(state, consignacao)} />
                  </td>
                </tr>
              );
            })}
          </CartaoTabela>
        </div>
      </div>
    </div>
  );
}
