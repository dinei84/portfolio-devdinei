import { useState, type Dispatch } from 'react';
import { InfoTip } from '../../components/InfoTip';
import { formatBRL } from '../../lib/money';
import {
  calcularFrete,
  mascarar,
  parseReais,
  parseTon,
  type Acao,
  type ResultadoFrete,
} from './domain';

export function Calculadoras({ dispatch }: { dispatch: Dispatch<Acao> }) {
  return (
    <div className="erp-hub">
      <h2 tabIndex={-1} data-titulo className="sr-only">
        Calculadoras
      </h2>
      <button type="button" onClick={() => dispatch({ type: 'ir', tela: { nome: 'calc-frete' } })}>
        FRETES
      </button>
      <button type="button" disabled>
        ICMS
        <small>fora do protótipo</small>
      </button>
    </div>
  );
}

const VAZIO = { valor: '', pedagio: '', peso: '', porcentagem: null as 70 | 80 | null };

export function CalcFrete({ dispatch }: { dispatch: Dispatch<Acao> }) {
  const [form, setForm] = useState(VAZIO);
  const [resultado, setResultado] = useState<ResultadoFrete | null>(null);
  const alertar = (texto: string) =>
    dispatch({ type: 'dialogo', dialogo: { tipo: 'alerta', texto } });

  const calcular = () => {
    const pesoKg = parseTon(form.peso) ?? 0;
    if (parseReais(form.valor) === 0 || pesoKg === 0) {
      alertar('Por favor, preencha todos os campos corretamente.');
    } else if (form.porcentagem === null) {
      alertar('Por favor, selecione uma porcentagem de adiantamento.');
    } else {
      setResultado(
        calcularFrete(parseReais(form.valor), parseReais(form.pedagio), pesoKg, form.porcentagem),
      );
    }
  };

  return (
    <div className="erp-calc">
      <header>
        <h2 tabIndex={-1} data-titulo>
          CALCULADORA DE FRETE
        </h2>
        <p>Preencha os campos com as informações do carregamento</p>
      </header>
      <form
        className="erp-calc-caixa"
        aria-label="Calculadora de frete"
        onSubmit={(e) => {
          e.preventDefault();
          calcular();
        }}
      >
        <label>
          Valor do Frete
          <input
            inputMode="numeric"
            placeholder="R$"
            value={form.valor}
            onChange={(e) => setForm({ ...form, valor: mascarar(e.target.value, 2) })}
          />
        </label>
        <label>
          Pedágio
          <input
            inputMode="numeric"
            placeholder="R$"
            value={form.pedagio}
            onChange={(e) => setForm({ ...form, pedagio: mascarar(e.target.value, 2) })}
          />
        </label>
        <label>
          Peso carregado
          <input
            inputMode="numeric"
            placeholder="00000"
            value={form.peso}
            onChange={(e) => setForm({ ...form, peso: mascarar(e.target.value, 3) })}
          />
        </label>
        <fieldset>
          <legend>Porcentagem de adiantamento:</legend>
          {([70, 80] as const).map((p) => (
            <label key={p}>
              <input
                type="radio"
                name="erp-adiantamento"
                checked={form.porcentagem === p}
                onChange={() => setForm({ ...form, porcentagem: p })}
              />
              {p}%
            </label>
          ))}
        </fieldset>
        <div className="erp-calc-botoes">
          <button type="submit" className="erp-calcular">
            Calcular
          </button>
          <button
            type="button"
            className="erp-limpar"
            onClick={() => {
              setForm(VAZIO);
              setResultado(null);
            }}
          >
            Limpar
          </button>
        </div>
        <dl aria-live="polite">
          <div>
            <dt>Valor do frete Unitário</dt>
            <dd>{resultado ? formatBRL(resultado.unitario) : 'R$'}</dd>
          </div>
          <div>
            <dt>
              Adiantamento
              <InfoTip
                nome="adiantamento"
                texto="O pedágio é descontado do total. O adiantamento é a porcentagem escolhida sobre esse valor, menos 1,8% de seguro."
              />
            </dt>
            <dd>{resultado ? formatBRL(resultado.adiantamento) : 'R$'}</dd>
          </div>
          <div>
            <dt>Valor Total do Frete</dt>
            <dd>{resultado ? formatBRL(resultado.total) : 'R$'}</dd>
          </div>
        </dl>
      </form>
      <button
        type="button"
        className="erp-calc-voltar"
        onClick={() => dispatch({ type: 'ir', tela: { nome: 'calculadoras' } })}
      >
        VOLTAR
      </button>
    </div>
  );
}
