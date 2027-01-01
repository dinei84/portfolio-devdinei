import type { Category, Child, Family, Status, Task } from './domain';

/** Família fictícia. */
export const PARENT = {
  name: 'Helena',
  email: 'helena@example.com',
  familyId: '7c1e4b0a-52d9-4f3e-9a6b-3d8f20c7e915',
};

const children: Child[] = [
  { id: 'lia', name: 'Lia', username: 'lia.r', birthDate: '2014-08-19', balanceMinutes: 130 },
  { id: 'theo', name: 'Theo', username: 'theo.r', birthDate: '2016-03-05', balanceMinutes: 85 },
];

/** Título, descrição, categoria, minutos, filho designado (só individual) e vínculo. */
type Row = [
  title: string,
  description: string | null,
  category: Category,
  rewardMinutes: number,
  individual: boolean,
  link?: [childId: string, status: Status],
];

const rows: Row[] = [
  [
    'Ler dois capítulos',
    'Contar a história no jantar.',
    'READING',
    40,
    true,
    ['lia', 'PENDING_APPROVAL'],
  ],
  [
    'Lista de matemática',
    'Exercícios 1 a 10 do caderno.',
    'SCHOOL',
    60,
    true,
    ['theo', 'PENDING_APPROVAL'],
  ],
  ['Guardar a louça', 'Pratos no armário de baixo.', 'CHORES', 20, false],
  ['Passear com o cachorro', 'Uma volta no quarteirão.', 'PHYSICAL', 30, false],
  [
    'Treino de bicicleta',
    'Com capacete, no parque.',
    'PHYSICAL',
    45,
    false,
    ['theo', 'IN_PROGRESS'],
  ],
  ['Organizar a mochila', 'Conferir a agenda.', 'SCHOOL', 15, true, ['lia', 'AVAILABLE']],
  ['Regar as plantas', null, 'CHORES', 20, false, ['lia', 'APPROVED']],
  ['Arrumar o quarto', 'Incluindo a escrivaninha.', 'CHORES', 30, true, ['theo', 'REJECTED']],
  ['Ler um conto', null, 'READING', 25, false, ['theo', 'APPROVED']],
  ['Trabalho de ciências', 'Maquete do sistema solar.', 'SCHOOL', 60, true, ['lia', 'APPROVED']],
  ['Aula de natação', null, 'PHYSICAL', 50, true, ['lia', 'APPROVED']],
  ['Ajudar a lavar o carro', null, 'CHORES', 60, false, ['theo', 'APPROVED']],
];

const tasks: Task[] = rows.map(
  ([title, description, category, rewardMinutes, individual, link], index) => ({
    id: `t${rows.length - index}`,
    title,
    description,
    category,
    type: individual ? 'INDIVIDUAL' : 'PUBLIC',
    rewardMinutes,
    assignment: link ? { childId: link[0], status: link[1], rewardMinutes } : null,
  }),
);

export const FAMILY: Family = {
  children,
  tasks,
  ledger: tasks.flatMap(({ id, assignment }) =>
    assignment?.status === 'APPROVED'
      ? [{ childId: assignment.childId, taskId: id, minutes: assignment.rewardMinutes }]
      : [],
  ),
  nextId: rows.length + 1,
};
