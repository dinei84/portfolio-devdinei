import { describe, expect, it } from 'vitest';
import {
  EMPTY_CHILD_FORM,
  EMPTY_TASK_FORM,
  claimTask,
  completeTask,
  createChild,
  createTask,
  formatBalance,
  formatReward,
  openTasksFor,
  reviewTask,
  type Family,
  type Result,
} from './domain';
import { FAMILY } from './fixtures';

function ok(result: Result): Family {
  if (!result.ok) throw new Error(result.message);
  return result.family;
}
const idOf = (family: Family, title: string) =>
  family.tasks.find((t) => t.title === title)?.id ?? 'inexistente';
const balance = (family: Family, id: string) =>
  family.children.find((child) => child.id === id)?.balanceMinutes;
const ledgerSum = (family: Family, id: string) =>
  family.ledger.filter((e) => e.childId === id).reduce((total, e) => total + e.minutes, 0);

describe('domínio do GameTime', () => {
  it('formata minutos como o app real', () => {
    expect([0, 85, 130].map(formatBalance)).toEqual(['0h 00min', '1h 25min', '2h 10min']);
    expect([45, 60, 90].map(formatReward)).toEqual(['45min', '1h', '1h 30min']);
  });

  it('nos dados iniciais, o saldo de cada filho é a soma do ledger', () => {
    for (const { id, balanceMinutes } of FAMILY.children)
      expect(ledgerSum(FAMILY, id)).toBe(balanceMinutes);
  });

  it('tarefa pública: o primeiro filho pega e ela some para o irmão', () => {
    const id = idOf(FAMILY, 'Guardar a louça');
    expect(completeTask(FAMILY, 'lia', id)).toMatchObject({
      ok: false,
      message: 'Pegue a tarefa antes de concluí-la',
    });
    const claimed = ok(claimTask(FAMILY, 'lia', id));
    expect(openTasksFor(claimed, 'lia').map((t) => t.id)).toContain(id);
    expect(openTasksFor(claimed, 'theo').map((t) => t.id)).not.toContain(id);
    expect(claimTask(claimed, 'theo', id)).toMatchObject({
      ok: false,
      message: 'Outro filho pegou esta tarefa primeiro',
    });
  });

  it('tarefa individual só aparece para o filho escolhido e não precisa ser pega', () => {
    const form = { ...EMPTY_TASK_FORM, title: ' Estudar ', type: 'INDIVIDUAL' as const };
    expect(createTask(FAMILY, form)).toMatchObject({
      ok: false,
      message: 'Tarefa individual exige escolher um filho',
    });
    const family = ok(createTask(FAMILY, { ...form, assigneeId: 'theo' }));
    const id = idOf(family, 'Estudar');
    expect(openTasksFor(family, 'theo')[0]?.id).toBe(id);
    expect(openTasksFor(family, 'lia').map((t) => t.id)).not.toContain(id);
    expect(completeTask(family, 'lia', id)).toMatchObject({ message: 'Tarefa não encontrada' });
    expect(completeTask(family, 'theo', id).ok).toBe(true);
  });

  it('só a aprovação credita, uma vez, com saldo e ledger iguais', () => {
    const id = idOf(FAMILY, 'Organizar a mochila');
    const pending = ok(completeTask(FAMILY, 'lia', id));
    expect(balance(pending, 'lia')).toBe(130);
    expect(completeTask(pending, 'lia', id).ok).toBe(false);

    const approved = ok(reviewTask(pending, id, true));
    expect(balance(approved, 'lia')).toBe(145);
    expect(ledgerSum(approved, 'lia')).toBe(145);
    expect(reviewTask(approved, id, true)).toMatchObject({
      ok: false,
      message: 'Esta tarefa não está aguardando aprovação',
    });

    const rejected = ok(reviewTask(pending, id, false));
    expect(balance(rejected, 'lia')).toBe(130);
    expect(rejected.ledger).toEqual(FAMILY.ledger);
    expect(openTasksFor(rejected, 'lia').map((t) => t.id)).not.toContain(id);
  });

  it('valida título e recompensa entre 1 e 1440', () => {
    expect(createTask(FAMILY, { ...EMPTY_TASK_FORM, rewardMinutes: '' })).toMatchObject({
      message: 'Dados inválidos',
      fieldErrors: {
        title: 'Título é obrigatório',
        rewardMinutes: 'Recompensa deve ser de pelo menos 1 minuto',
      },
    });
    const form = { ...EMPTY_TASK_FORM, title: 'x' };
    expect(createTask(FAMILY, { ...form, rewardMinutes: '1441' }).ok).toBe(false);
    expect(createTask(FAMILY, { ...form, rewardMinutes: '1440' }).ok).toBe(true);
  });

  it('cadastra filho com usuário normalizado e recusa repetido, senha curta e data futura', () => {
    const form = { name: 'Nina', username: 'Nina.R', password: 'jogo123', birthDate: '2018-01-02' };
    const family = ok(createChild(FAMILY, form, '2026-01-01'));
    expect(family.children.at(-1)).toMatchObject({ username: 'nina.r', balanceMinutes: 0 });
    expect(createChild(family, form, '2026-01-01')).toMatchObject({
      message: "O usuário 'nina.r' já está em uso. Escolha outro.",
    });
    expect(
      createChild(FAMILY, { ...form, password: '123', birthDate: '2026-01-01' }, '2026-01-01'),
    ).toMatchObject({
      fieldErrors: {
        password: 'Senha deve ter entre 6 e 72 caracteres',
        birthDate: 'Data de nascimento deve estar no passado',
      },
    });
    expect(createChild(FAMILY, EMPTY_CHILD_FORM, '2026-01-01').ok).toBe(false);
  });
});
