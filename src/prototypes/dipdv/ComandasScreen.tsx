import type { Dispatch } from 'react';
import { formatBRL, sumCents } from '../../lib/money';
import {
  contar,
  nomeDe,
  ROTULO_TIPO,
  tempoDe,
  totalDe,
  type Acao,
  type Estado,
  type TipoComanda,
} from './domain';
import { Icone, type NomeIcone } from './icons';

export function Indicador({
  rotulo,
  valor,
  alerta,
}: {
  rotulo: string;
  valor: string;
  alerta?: boolean;
}) {
  return (
    <div className="dp-cartao dp-indicador" data-alerta={alerta}>
      <p className="dp-rotulo">{rotulo}</p>
      <strong className="dp-num">{valor}</strong>
    </div>
  );
}

const ICONE_TIPO: Record<TipoComanda, NomeIcone> = {
  TABLE: 'mesa',
  COUNTER: 'balcao',
  DELIVERY: 'delivery',
};
const FILTROS: readonly [TipoComanda | null, string][] = [
  [null, 'Todas'],
  ['TABLE', 'Mesas'],
  ['COUNTER', 'Balcão'],
  ['DELIVERY', 'Delivery'],
];

export function TelaComandas({ estado, dispatch }: { estado: Estado; dispatch: Dispatch<Acao> }) {
  const { comandas, tipo } = estado;
  const aberto = sumCents(...comandas.map(totalDe));
  const maisAntiga = Math.max(0, ...comandas.map((comanda) => comanda.minutos));
  const visiveis = tipo ? comandas.filter((comanda) => comanda.tipo === tipo) : comandas;
  const nova = () => dispatch({ type: 'ui', mudar: { dialogo: { nome: 'nova' } } });

  return (
    <>
      <header className="dp-topo">
        <div>
          <h2>Comandas abertas</h2>
          <p>{contar(comandas.length, 'comanda', 'comandas')} em aberto</p>
        </div>
        {estado.caixa && (
          <button type="button" className="dp-btn dp-btn--primario" onClick={nova}>
            <Icone nome="mais" stroke={2.5} />
            Nova comanda
          </button>
        )}
      </header>
      {comandas.length === 0 ? (
        <div className="dp-vazio">
          <Icone nome="carrinho" size={32} />
          <p>Nenhuma comanda aberta no momento</p>
        </div>
      ) : (
        <div className="dp-conteudo">
          <div className="dp-indicadores">
            <Indicador rotulo="Abertas" valor={String(comandas.length)} />
            <Indicador rotulo="Valor em aberto" valor={formatBRL(aberto)} />
            <Indicador
              rotulo="Ticket médio"
              valor={formatBRL(Math.round(aberto / comandas.length))}
            />
            <Indicador rotulo="Mais antiga" valor={tempoDe(maisAntiga)} alerta={maisAntiga > 60} />
          </div>
          <div className="dp-chips" role="group" aria-label="Filtrar por tipo">
            {FILTROS.map(([chave, rotulo]) => (
              <button
                key={rotulo}
                type="button"
                className="dp-chip dp-chip--tipo"
                aria-pressed={tipo === chave}
                onClick={() => dispatch({ type: 'ui', mudar: { tipo: chave } })}
              >
                {rotulo} (
                {chave ? comandas.filter((c) => c.tipo === chave).length : comandas.length})
              </button>
            ))}
          </div>
          {visiveis.length === 0 ? (
            <p className="dp-sem-produto">
              Nenhuma comanda do tipo &apos;{FILTROS.find(([chave]) => chave === tipo)?.[1]}&apos;
              no momento
            </p>
          ) : (
            <ul className="dp-quadro">
              {visiveis.map((comanda) => {
                const nome = nomeDe(comanda);
                const linhas = comanda.itens.length;
                const abrir = () => dispatch({ type: 'selecionar', comanda: comanda.id });
                return (
                  <li key={comanda.id} className="dp-cartao dp-comanda" data-tipo={comanda.tipo}>
                    <header>
                      {comanda.tipo && <Icone nome={ICONE_TIPO[comanda.tipo]} />}
                      <div>
                        <p>{comanda.tipo ? ROTULO_TIPO[comanda.tipo] : 'Sem tipo'}</p>
                        <h3>{comanda.nome ?? `#${comanda.numero}`}</h3>
                      </div>
                      <button
                        type="button"
                        className="dp-lixeira"
                        aria-label={`Cancelar comanda ${nome}`}
                        title="Cancelar comanda"
                        onClick={() =>
                          dispatch({
                            type: 'ui',
                            mudar: { dialogo: { nome: 'cancelar', comanda: comanda.id } },
                          })
                        }
                      >
                        <Icone nome="lixeira" size={15} />
                      </button>
                      <span className="dp-selo" data-alerta={comanda.minutos > 60}>
                        <Icone nome="relogio" size={11} />
                        {tempoDe(comanda.minutos)}
                      </span>
                    </header>
                    <p className="dp-comanda-itens">
                      {linhas ? contar(linhas, 'item', 'itens') : 'Comanda vazia'}
                    </p>
                    <footer>
                      <strong className="dp-num">{formatBRL(totalDe(comanda))}</strong>
                      <button
                        type="button"
                        className="dp-btn"
                        aria-label={`Abrir ${nome}`}
                        onClick={abrir}
                      >
                        Abrir
                      </button>
                      <button
                        type="button"
                        className="dp-btn dp-btn--primario"
                        aria-label={`Fechar ${nome}`}
                        disabled={linhas === 0}
                        onClick={abrir}
                      >
                        Fechar
                      </button>
                    </footer>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
