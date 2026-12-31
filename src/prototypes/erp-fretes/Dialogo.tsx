import { useLayoutEffect, useRef, type Dispatch } from 'react';
import { formatBRL } from '../../lib/money';
import {
  carregadoKg,
  CENTROS,
  formatData,
  formatTon,
  saldoKg,
  type Acao,
  type Dados,
  type Dialogo as TipoDialogo,
} from './domain';

export function Dialogo(props: { dialogo: TipoDialogo; dados: Dados; dispatch: Dispatch<Acao> }) {
  const { dialogo, dados, dispatch } = props;
  const fundo = useRef<HTMLDivElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const fechar = () => dispatch({ type: 'dialogo', dialogo: null });

  // Centraliza na parte visível do app: no celular ele é bem mais alto que a tela.
  useLayoutEffect(() => {
    if (!fundo.current || !caixa.current) return;
    const area = fundo.current.getBoundingClientRect();
    const topo = Math.max(0, -area.top);
    const base = Math.min(area.height, window.innerHeight - area.top);
    const livre = base - topo - caixa.current.offsetHeight;
    caixa.current.style.top = `${topo + Math.max(12, livre / 2)}px`;
    caixa.current.querySelector<HTMLElement>('[data-foco]')?.focus({ preventScroll: true });
  }, [dialogo]);

  const frete =
    dialogo.tipo === 'detalhes' ? dados.fretes.find((f) => f.id === dialogo.id) : undefined;
  const confirma = dialogo.tipo === 'excluir-frete' || dialogo.tipo === 'excluir-carregamento';
  const texto =
    dialogo.tipo === 'alerta'
      ? dialogo.texto
      : `Tem certeza que deseja excluir este ${
          dialogo.tipo === 'excluir-frete' ? 'frete' : 'carregamento'
        } permanentemente?`;

  return (
    <div
      ref={fundo}
      className="erp-fundo"
      onClick={(e) => {
        if (e.target === e.currentTarget && frete) fechar();
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          fechar();
        }
      }}
    >
      {frete ? (
        <div
          ref={caixa}
          role="dialog"
          aria-modal="true"
          aria-labelledby="erp-detalhes"
          className="erp-popup"
        >
          <button
            type="button"
            className="erp-fechar"
            aria-label="Fechar"
            data-foco
            onClick={fechar}
          >
            ×
          </button>
          <h2 id="erp-detalhes">Detalhes do Frete</h2>
          <dl tabIndex={0} aria-label="Dados do frete">
            {(
              [
                ['Data', formatData(frete.data)],
                ['Centro de Custo', CENTROS[frete.centro]],
                ['Cliente', frete.cliente],
                ['Representante', frete.representante],
                ['CNPJ', frete.cnpj],
                ['IE', frete.ie],
                ['Telefone', frete.telefone],
                ['Destinatário', frete.destinatario],
                ['Destino', frete.destino],
                ['Estado', frete.estado],
                ['Troca de NFe', frete.destinotroca || 'Sem Troca de NFe'],
                ['Pedido', frete.pedido],
                ['Liberado', `${formatTon(frete.liberadoKg)} Ton`],
                ['Carregado', `${formatTon(carregadoKg(dados, frete.id))} Ton`],
                ['Saldo', `${formatTon(saldoKg(dados, frete))} Ton`],
                ['Valor do Frete', formatBRL(frete.freteEmpresa)],
                ['Localização', frete.localizacao || 'Nenhuma'],
                ['Observações', frete.observacao || 'Nenhuma'],
              ] as const
            ).map(([nome, valor]) => (
              <div key={nome}>
                <dt>{nome}:</dt>
                <dd>{valor || 'N/A'}</dd>
              </div>
            ))}
          </dl>
        </div>
      ) : (
        <div
          ref={caixa}
          role="alertdialog"
          aria-modal="true"
          aria-label={confirma ? 'Confirmação' : 'Aviso'}
          aria-describedby="erp-alerta"
          className="erp-alerta"
        >
          <p id="erp-alerta">{texto}</p>
          <div>
            {confirma && (
              <button type="button" className="erp-cancelar" onClick={fechar}>
                Cancelar
              </button>
            )}
            <button
              type="button"
              data-foco
              onClick={() => (confirma ? dispatch({ type: 'confirmar-exclusao' }) : fechar())}
            >
              OK
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
