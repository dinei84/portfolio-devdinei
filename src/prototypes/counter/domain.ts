import { INITIAL_COUNTER } from './fixtures';

export interface CounterState {
  count: number;
}

export type CounterAction = { type: 'increment' } | { type: 'decrement' } | { type: 'reset' };

/**
 * Redutor do contador de exemplo (T-04). O `reset` devolve o estado de
 * `fixtures.ts`, provando o padrão domain/fixtures/reset (CA-09).
 */
export function counterReducer(state: CounterState, action: CounterAction): CounterState {
  switch (action.type) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    case 'reset':
      return INITIAL_COUNTER;
  }
}
