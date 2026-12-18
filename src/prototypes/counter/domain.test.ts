import { describe, expect, it } from 'vitest';
import { counterReducer } from './domain';
import { INITIAL_COUNTER } from './fixtures';

describe('contador: padrão domain/fixtures/reset', () => {
  it('incrementa e decrementa o contador', () => {
    let state = counterReducer(INITIAL_COUNTER, { type: 'increment' });
    state = counterReducer(state, { type: 'increment' });
    state = counterReducer(state, { type: 'decrement' });
    expect(state).toEqual({ count: 1 });
  });

  it('reset devolve o estado inicial de fixtures.ts (CA-09)', () => {
    let state = counterReducer(INITIAL_COUNTER, { type: 'increment' });
    state = counterReducer(state, { type: 'increment' });
    expect(state.count).toBe(2);
    expect(counterReducer(state, { type: 'reset' })).toEqual(INITIAL_COUNTER);
    expect(INITIAL_COUNTER).toEqual({ count: 0 });
  });
});
