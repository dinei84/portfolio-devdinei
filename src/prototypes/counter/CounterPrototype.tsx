import { useReducer } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { counterReducer } from './domain';
import { INITIAL_COUNTER } from './fixtures';

/** Estilo dos botões do contador: secundário, 44 px (igual ao Button.astro). */
const BUTTON_CLASS =
  'inline-flex min-h-(--tap) cursor-pointer items-center justify-center gap-2 rounded-control border border-border-strong bg-transparent px-5 py-2 text-[0.9375rem]/[1.2] font-semibold text-text no-underline transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px hover:border-text hover:bg-surface-2 hover:text-text';

/**
 * Protótipo de exemplo (contador) que prova o padrão domain/fixtures/reset.
 * A T-11 a T-15 trocam este exemplo pelos protótipos reais de cada projeto.
 * Também é a referência de uso do InfoTip e do aviso do protótipo (T-20).
 * Não apague quando nenhuma página usar mais: é a referência do JS compartilhado no
 * `npm run size` (T-21, scripts/size/referencia.astro).
 */
export function CounterPrototype({ aviso, contatoHref }: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(counterReducer, INITIAL_COUNTER);

  return (
    <PrototypeShell
      onReset={() => dispatch({ type: 'reset' })}
      aviso={aviso}
      contatoHref={contatoHref}
    >
      <div className="space-y-4 p-4">
        <p className="m-0 text-h3">
          Contagem: <span data-testid="count">{state.count}</span>
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => dispatch({ type: 'increment' })}
            className={BUTTON_CLASS}
          >
            +1
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: 'decrement' })}
            className={BUTTON_CLASS}
          >
            -1
          </button>
        </div>
        {/* Nome e texto de exemplo do design da T-20, não o texto final do vislumbre. */}
        <p className="m-0 flex items-center gap-1 text-small text-muted">
          Exemplo de ícone de informação: Validação de domínio
          <InfoTip
            nome="Validação de domínio"
            texto="Uma operação não avança sem motorista e veículo válidos. A validação fica no domínio, não só na tela."
          />
        </p>
      </div>
    </PrototypeShell>
  );
}
