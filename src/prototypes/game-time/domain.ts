/**
 * Regras do GameTime, espelhando o backend real:
 * - tarefa pública nasce sem vínculo; o primeiro filho que pega cria o único vínculo (ADR-007);
 * - tarefa individual já nasce vinculada ao filho escolhido;
 * - só a aprovação do responsável credita o saldo, uma única vez, junto com o ledger (ADR-008).
 * Tudo puro: datas entram pela ação, ids vêm de um contador no estado.
 */

export type Category = 'CHORES' | 'READING' | 'PHYSICAL' | 'SCHOOL';
/** GROUP existe no banco, mas a API ainda recusa; por isso não aparece aqui. */
export type TaskType = 'PUBLIC' | 'INDIVIDUAL';
export type Status = 'AVAILABLE' | 'IN_PROGRESS' | 'PENDING_APPROVAL' | 'APPROVED' | 'REJECTED';

export interface Child {
  id: string;
  name: string;
  username: string;
  birthDate: string;
  balanceMinutes: number;
}

export interface Assignment {
  childId: string;
  status: Status;
  /** Copiada da tarefa quando o vínculo nasce: é o valor combinado. */
  rewardMinutes: number;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  category: Category;
  type: TaskType;
  rewardMinutes: number;
  assignment: Assignment | null;
}

export interface LedgerEntry {
  childId: string;
  taskId: string;
  minutes: number;
}

export interface Family {
  children: Child[];
  /** Da mais recente para a mais antiga, como a listagem real. */
  tasks: Task[];
  ledger: LedgerEntry[];
  nextId: number;
}

export interface TaskForm {
  title: string;
  description: string;
  category: Category;
  type: TaskType;
  rewardMinutes: string;
  assigneeId: string;
}

export interface ChildForm {
  name: string;
  username: string;
  password: string;
  birthDate: string;
}

export type FieldErrors = Partial<Record<keyof TaskForm | keyof ChildForm, string>>;
export type Result =
  | { ok: true; family: Family; message: string }
  | { ok: false; message: string; fieldErrors?: FieldErrors };

export const EMPTY_TASK_FORM: TaskForm = {
  title: '',
  description: '',
  category: 'CHORES',
  type: 'PUBLIC',
  rewardMinutes: '30',
  assigneeId: '',
};
export const EMPTY_CHILD_FORM: ChildForm = { name: '', username: '', password: '', birthDate: '' };

const fail = (message: string, fieldErrors?: FieldErrors): Result => ({
  ok: false,
  message,
  fieldErrors,
});

/* ---------- Formatos (iguais aos do frontend real) ---------- */

export function formatBalance(minutes: number): string {
  return `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}min`;
}

export function formatReward(minutes: number): string {
  if (minutes < 60) return `${minutes}min`;
  return minutes % 60 === 0 ? `${minutes / 60}h` : formatBalance(minutes);
}

export function formatBirthDate(iso: string): string {
  return iso.split('-').reverse().join('/');
}

/* ---------- Consultas ---------- */

/** Públicas que ninguém pegou, mais as deste filho que ainda estão abertas. */
export function openTasksFor(family: Family, childId: string): Task[] {
  return family.tasks.filter(({ type, assignment }) =>
    assignment === null
      ? type === 'PUBLIC'
      : assignment.childId === childId &&
        (assignment.status === 'AVAILABLE' || assignment.status === 'IN_PROGRESS'),
  );
}

export function childrenByName(family: Family): Child[] {
  return [...family.children].sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/* ---------- Comandos ---------- */

export function createTask(family: Family, form: TaskForm): Result {
  const title = form.title.trim();
  const reward = Math.trunc(Number(form.rewardMinutes));
  const errors: FieldErrors = {};
  if (!title) errors.title = 'Título é obrigatório';
  else if (title.length > 150) errors.title = 'Título deve ter no máximo 150 caracteres';
  if (form.description.length > 2000)
    errors.description = 'Descrição deve ter no máximo 2000 caracteres';
  if (!(reward >= 1)) errors.rewardMinutes = 'Recompensa deve ser de pelo menos 1 minuto';
  else if (reward > 1440)
    errors.rewardMinutes = 'Recompensa deve ser de no máximo 1440 minutos (24 horas)';
  if (Object.keys(errors).length > 0) return fail('Dados inválidos', errors);

  let assignee: Child | undefined;
  if (form.type === 'INDIVIDUAL') {
    if (!form.assigneeId) return fail('Tarefa individual exige escolher um filho');
    assignee = family.children.find((child) => child.id === form.assigneeId);
    if (!assignee) return fail('Filho não encontrado nesta família');
  }

  const task: Task = {
    id: `t${family.nextId}`,
    title,
    description: form.description.trim() || null,
    category: form.category,
    type: form.type,
    rewardMinutes: reward,
    assignment: assignee
      ? { childId: assignee.id, status: 'AVAILABLE', rewardMinutes: reward }
      : null,
  };
  return {
    ok: true,
    family: { ...family, tasks: [task, ...family.tasks], nextId: family.nextId + 1 },
    message: assignee
      ? `"${title}" criada para ${assignee.name}.`
      : `"${title}" criada e disponível para todos os filhos.`,
  };
}

/** `today` em ISO (AAAA-MM-DD). A senha só é validada; o protótipo não a guarda. */
export function createChild(family: Family, form: ChildForm, today: string): Result {
  const name = form.name.trim();
  const username = form.username.trim().toLowerCase();
  const errors: FieldErrors = {};
  if (!name) errors.name = 'Nome é obrigatório';
  else if (name.length > 100) errors.name = 'Nome deve ter no máximo 100 caracteres';
  if (!username) errors.username = 'Usuário é obrigatório';
  else if (!/^[A-Za-z0-9._-]+$/.test(form.username))
    errors.username = 'Usuário aceita apenas letras, números, ponto, hífen e sublinhado';
  else if (username.length < 3 || username.length > 50)
    errors.username = 'Usuário deve ter entre 3 e 50 caracteres';
  if (!form.password.trim()) errors.password = 'Senha é obrigatória';
  else if (form.password.length < 6 || form.password.length > 72)
    errors.password = 'Senha deve ter entre 6 e 72 caracteres';
  if (!form.birthDate) errors.birthDate = 'Data de nascimento é obrigatória';
  else if (form.birthDate >= today) errors.birthDate = 'Data de nascimento deve estar no passado';
  if (Object.keys(errors).length > 0) return fail('Dados inválidos', errors);

  if (family.children.some((child) => child.username === username))
    return fail(`O usuário '${username}' já está em uso. Escolha outro.`);

  const child: Child = {
    id: `c${family.nextId}`,
    name,
    username,
    birthDate: form.birthDate,
    balanceMinutes: 0,
  };
  return {
    ok: true,
    family: { ...family, children: [...family.children, child], nextId: family.nextId + 1 },
    message: `${name} cadastrado. Ele entra com o usuário "${username}".`,
  };
}

function withAssignment(family: Family, taskId: string, assignment: Assignment): Family {
  return {
    ...family,
    tasks: family.tasks.map((task) => (task.id === taskId ? { ...task, assignment } : task)),
  };
}

export function claimTask(family: Family, childId: string, taskId: string): Result {
  const task = family.tasks.find(({ id }) => id === taskId);
  if (!task) return fail('Tarefa não encontrada');
  if (task.type !== 'PUBLIC') return fail('Só tarefa pública precisa ser pega; a sua já é sua');
  if (task.assignment) return fail('Outro filho pegou esta tarefa primeiro');
  return {
    ok: true,
    family: withAssignment(family, taskId, {
      childId,
      status: 'IN_PROGRESS',
      rewardMinutes: task.rewardMinutes,
    }),
    message: `"${task.title}" é sua. Boa sorte!`,
  };
}

export function completeTask(family: Family, childId: string, taskId: string): Result {
  const task = family.tasks.find(({ id }) => id === taskId);
  if (!task) return fail('Tarefa não encontrada');
  const { assignment } = task;
  if (assignment?.childId !== childId)
    return fail(
      task.type === 'PUBLIC' ? 'Pegue a tarefa antes de concluí-la' : 'Tarefa não encontrada',
    );
  if (assignment.status !== 'AVAILABLE' && assignment.status !== 'IN_PROGRESS')
    return fail('Esta tarefa já foi enviada para aprovação');
  return {
    ok: true,
    family: withAssignment(family, taskId, { ...assignment, status: 'PENDING_APPROVAL' }),
    message: `"${task.title}" foi enviada para aprovação.`,
  };
}

/** Aprovar muda status, saldo e ledger juntos; rejeitar só muda o status. */
export function reviewTask(family: Family, taskId: string, approve: boolean): Result {
  const task = family.tasks.find(({ id }) => id === taskId);
  if (!task) return fail('Tarefa não encontrada');
  const { assignment } = task;
  const child = family.children.find(({ id }) => id === assignment?.childId);
  if (!assignment || !child || assignment.status !== 'PENDING_APPROVAL')
    return fail('Esta tarefa não está aguardando aprovação');

  const reviewed = withAssignment(family, taskId, {
    ...assignment,
    status: approve ? 'APPROVED' : 'REJECTED',
  });
  if (!approve)
    return {
      ok: true,
      family: reviewed,
      message: `"${task.title}" foi rejeitada. Nenhum minuto creditado.`,
    };

  const minutes = assignment.rewardMinutes;
  const balanceMinutes = child.balanceMinutes + minutes;
  return {
    ok: true,
    family: {
      ...reviewed,
      children: family.children.map((c) => (c.id === child.id ? { ...c, balanceMinutes } : c)),
      ledger: [...family.ledger, { childId: child.id, taskId, minutes }],
    },
    message: `${child.name} recebeu ${formatReward(minutes)}. Saldo agora: ${formatReward(balanceMinutes)}.`,
  };
}

/* ---------- Estado da tela ---------- */

export type Route = 'dashboard' | 'tasks' | 'children' | 'my-tasks';

export interface Feedback {
  /** Card que mostra a mensagem. */
  at: 'task-form' | 'child-form' | 'list';
  ok: boolean;
  text: string;
  fieldErrors: FieldErrors;
}

export interface State {
  family: Family;
  /** `null` é a mãe; senão, o id do filho. */
  viewer: string | null;
  route: Route;
  page: number;
  taskForm: TaskForm;
  childForm: ChildForm;
  feedback: Feedback | null;
}

export type Action =
  | { type: 'reset'; family: Family }
  | { type: 'view'; viewer: string | null }
  | { type: 'go'; route: Route }
  | { type: 'page'; page: number }
  | { type: 'editTask'; patch: Partial<TaskForm> }
  | { type: 'editChild'; patch: Partial<ChildForm> }
  | { type: 'createTask' }
  | { type: 'createChild'; today: string }
  | { type: 'claim' | 'complete' | 'approve' | 'reject'; taskId: string };

export function initialState(family: Family): State {
  return { family, viewer: null, ...freshScreen, route: 'dashboard' };
}

/** Trocar de tela desmonta a anterior: formulários, mensagens e página recomeçam. */
const freshScreen = {
  page: 0,
  taskForm: EMPTY_TASK_FORM,
  childForm: EMPTY_CHILD_FORM,
  feedback: null,
};

function apply(state: State, at: Feedback['at'], result: Result): State {
  const fieldErrors = result.ok ? {} : (result.fieldErrors ?? {});
  return {
    ...state,
    family: result.ok ? result.family : state.family,
    feedback: { at, ok: result.ok, text: result.message, fieldErrors },
  };
}

export function reducer(state: State, action: Action): State {
  const { family, viewer } = state;
  switch (action.type) {
    case 'reset':
      return initialState(action.family);
    case 'view':
      return { ...state, ...freshScreen, viewer: action.viewer, route: 'dashboard' };
    case 'go':
      return { ...state, ...freshScreen, route: action.route };
    case 'page':
      return { ...state, page: action.page };
    case 'editTask':
      return { ...state, taskForm: { ...state.taskForm, ...action.patch } };
    case 'editChild':
      return { ...state, childForm: { ...state.childForm, ...action.patch } };
    case 'createTask': {
      const { category, type } = state.taskForm;
      const next = apply(state, 'task-form', createTask(family, state.taskForm));
      if (!next.feedback?.ok) return next;
      return { ...next, page: 0, taskForm: { ...EMPTY_TASK_FORM, category, type } };
    }
    case 'createChild': {
      const next = apply(state, 'child-form', createChild(family, state.childForm, action.today));
      return next.feedback?.ok ? { ...next, childForm: EMPTY_CHILD_FORM } : next;
    }
    case 'claim':
      return viewer ? apply(state, 'list', claimTask(family, viewer, action.taskId)) : state;
    case 'complete':
      return viewer ? apply(state, 'list', completeTask(family, viewer, action.taskId)) : state;
    case 'approve':
    case 'reject':
      return viewer
        ? state
        : apply(state, 'list', reviewTask(family, action.taskId, action.type === 'approve'));
  }
}
