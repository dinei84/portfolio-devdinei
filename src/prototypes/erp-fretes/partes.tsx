import type { ReactNode } from 'react';

export function Cabecalho(props: { titulo: string; subtitulo: string; preto?: boolean }) {
  return (
    <header className="erp-cabecalho">
      <h2 tabIndex={-1} data-titulo className={props.preto ? 'erp-titulo-preto' : undefined}>
        {props.titulo}
      </h2>
      <p>{props.subtitulo}</p>
    </header>
  );
}

export function IconeMais() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="currentColor">
      <path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z" />
    </svg>
  );
}

/** Gráfico de barras no estilo padrão do Chart.js. Os números já estão em texto ao lado. */
export function Barras(props: {
  itens: readonly { nome: string; valor: number }[];
  cor: string;
  legenda: string;
}) {
  const maior = Math.max(1, ...props.itens.map((i) => i.valor));
  const base = 10 ** Math.floor(Math.log10(maior));
  const passo = maior / base > 5 ? base * 2 : maior / base > 2 ? base : base / 2;
  const topo = Math.ceil(maior / passo) * passo;
  const marcas = Array.from({ length: Math.round(topo / passo) + 1 }, (_, i) => i * passo);
  return (
    <div className="erp-grafico" aria-hidden="true">
      <p className="erp-legenda">
        <span>
          <i style={{ background: props.cor }} />
          {props.legenda}
        </span>
      </p>
      <div className="erp-plot">
        {marcas.map((m) => (
          <span key={m} className="erp-marca" style={{ bottom: `${(m / topo) * 100}%` }}>
            <b>{m.toLocaleString('pt-BR')}</b>
          </span>
        ))}
        <div className="erp-barras">
          {props.itens.map((i) => (
            <span key={i.nome}>
              <i style={{ height: `${(i.valor / topo) * 100}%`, background: props.cor }} />
            </span>
          ))}
        </div>
      </div>
      <div className="erp-eixo">
        {props.itens.map((i) => (
          <span key={i.nome}>{i.nome}</span>
        ))}
      </div>
    </div>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="erp-secao">
      <legend>{titulo}</legend>
      <div className="erp-linha">{children}</div>
    </fieldset>
  );
}
