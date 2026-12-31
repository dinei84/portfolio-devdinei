import type { Dispatch } from 'react';
import { InfoTip } from '../../components/InfoTip';
import { formatBRL } from '../../lib/money';
import { Indicador } from './ComandasScreen';
import { resumoCaixa, type Acao, type Caixa, type Dialogo } from './domain';
import { Icone } from './icons';

export function TelaCaixa({ caixa, dispatch }: { caixa: Caixa | null; dispatch: Dispatch<Acao> }) {
  const abrir = (dialogo: Dialogo) => dispatch({ type: 'ui', mudar: { dialogo } });

  if (!caixa) {
    return (
      <>
        <header className="dp-topo">
          <div>
            <h2>Caixa</h2>
            <p>Nenhum caixa aberto</p>
          </div>
        </header>
        <div className="dp-vazio">
          <Icone nome="carteira" size={32} />
          <p>Nenhum caixa aberto no momento</p>
          <button
            type="button"
            className="dp-btn dp-btn--primario"
            onClick={() => abrir({ nome: 'abrir-caixa' })}
          >
            Abrir caixa
          </button>
        </div>
      </>
    );
  }

  const { suprimentos, sangrias, esperado } = resumoCaixa(caixa);
  const vendas = caixa.dinheiro + caixa.pix;
  const parteDinheiro = vendas ? Math.round((caixa.dinheiro / vendas) * 100) : 0;

  return (
    <>
      <header className="dp-topo">
        <div>
          <h2>Caixa</h2>
          <p>
            Aberto há {Math.floor(caixa.minutos / 60)}h {caixa.minutos % 60}min
          </p>
        </div>
      </header>
      <div className="dp-caixa-acoes">
        <button
          type="button"
          className="dp-btn"
          onClick={() => abrir({ nome: 'movimento', tipo: 'SUPPLY' })}
        >
          <Icone nome="suprimento" size={14} />
          Suprimento
        </button>
        <button
          type="button"
          className="dp-btn"
          onClick={() => abrir({ nome: 'movimento', tipo: 'BLEEDING' })}
        >
          <Icone nome="sangria" size={14} />
          Sangria
        </button>
        <button
          type="button"
          className="dp-btn dp-btn--perigo"
          onClick={() => abrir({ nome: 'fechar-caixa' })}
        >
          Fechar caixa
        </button>
      </div>
      <div className="dp-conteudo dp-caixa">
        <div>
          <div className="dp-indicadores">
            <Indicador rotulo="Saldo no caixa" valor={formatBRL(esperado)} />
            <Indicador rotulo="Vendas em dinheiro" valor={formatBRL(caixa.dinheiro)} />
            <Indicador rotulo="Vendas em PIX" valor={formatBRL(caixa.pix)} />
          </div>
          <section className="dp-cartao">
            <h3 className="dp-cartao-titulo">Movimentações</h3>
            {caixa.movimentos.length === 0 ? (
              <p className="dp-sem-produto">Nenhuma movimentação registrada</p>
            ) : (
              <table>
                <thead>
                  <tr>
                    <th scope="col">Horário</th>
                    <th scope="col">Tipo</th>
                    <th scope="col">Descrição</th>
                    <th scope="col">Valor</th>
                  </tr>
                </thead>
                <tbody>
                  {caixa.movimentos.map(({ id, tipo, hora, descricao, valor }) => (
                    <tr key={id} data-tipo={tipo}>
                      <td>{hora}</td>
                      <td>
                        <span className="dp-selo" data-alerta={tipo === 'BLEEDING'}>
                          {tipo === 'SUPPLY' ? 'Suprimento' : 'Sangria'}
                        </span>
                      </td>
                      <td>{descricao}</td>
                      <td className="dp-num">
                        {tipo === 'SUPPLY' ? '+' : '−'}
                        {formatBRL(valor)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
        <div className="dp-caixa-lado">
          <section className="dp-cartao dp-resumo">
            <h3>
              Resumo de fechamento
              <InfoTip
                nome="Resumo de fechamento"
                texto="No sistema real, cada pagamento leva uma chave única. Se a rede falhar e o app reenviar a mesma venda, o servidor devolve o registro que já existe, sem cobrar de novo."
              />
            </h3>
            <dl>
              <div>
                <dt>Abertura</dt>
                <dd className="dp-num">{formatBRL(caixa.abertura)}</dd>
              </div>
              <div data-tipo="SUPPLY">
                <dt>Suprimentos</dt>
                <dd className="dp-num">+{formatBRL(suprimentos)}</dd>
              </div>
              <div data-tipo="BLEEDING">
                <dt>Sangrias</dt>
                <dd className="dp-num">−{formatBRL(sangrias)}</dd>
              </div>
              <div>
                <dt>Vendas em dinheiro</dt>
                <dd className="dp-num">{formatBRL(caixa.dinheiro)}</dd>
              </div>
              <div>
                <dt>Esperado em caixa</dt>
                <dd className="dp-num" data-testid="esperado">
                  {formatBRL(esperado)}
                </dd>
              </div>
            </dl>
          </section>
          <section className="dp-cartao dp-resumo">
            <h3>Mix de pagamento</h3>
            {vendas === 0 ? (
              <p className="dp-sem-produto">Sem vendas registradas</p>
            ) : (
              <>
                <div className="dp-mix" aria-hidden="true">
                  <span style={{ width: `${parteDinheiro}%` }} />
                </div>
                <p className="dp-mix-legenda">
                  <span>
                    <i />
                    <Icone nome="caixa" size={12} />
                    Dinheiro {parteDinheiro}%
                  </span>
                  <span>
                    <i />
                    <Icone nome="pix" size={12} />
                    PIX {100 - parteDinheiro}%
                  </span>
                </p>
              </>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
