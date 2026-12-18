import { useReducer } from 'react';
import { PrototypeShell } from '../PrototypeShell';
import { counterReducer } from './domain';
import { INITIAL_COUNTER } from './fixtures';

/** Estilo dos botões do contador: secundário, 44 px (igual ao Button.astro). */
const BUTTON_CLASS =
  'inline-flex min-h-(--tap) cursor-pointer items-center justify-center gap-2 rounded-control border border-border-strong bg-transparent px-5 py-2 text-[0.9375rem]/[1.2] font-semibold text-text no-underline transition-[background-color,border-color,color,transform] duration-(--duration-fast) active:translate-y-px hover:border-text hover:bg-surface-2 hover:text-text';

/**
 * Protótipo de exemplo (contador) que prova o padrão domain/fixtures/reset.
 * A T-11 a T-15 trocam este exemplo pelos protótipos reais de cada projeto.
 */
export function CounterPrototype() {
  const [state, dispatch] = useReducer(counterReducer, INITIAL_COUNTER);

  return (
    <PrototypeShell onReset={() => dispatch({ type: 'reset' })}>
      <div className="space-y-4">
        <p className="m-0 text-body text-muted">
          Exemplo mínimo para provar a infraestrutura de protótipo. O protótipo real de cada projeto
          chega nas próximas tarefas.
        </p>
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
      </div>
    </PrototypeShell>
  );
}
