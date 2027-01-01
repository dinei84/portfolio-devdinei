import { useEffect, useReducer, useRef, type Dispatch, type ReactNode } from 'react';
import { InfoTip } from '../../components/InfoTip';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import {
  childrenByName,
  formatBalance,
  formatBirthDate,
  formatReward,
  initialState,
  openTasksFor,
  reducer,
  type Action,
  type Category,
  type Child,
  type Feedback,
  type Route,
  type State,
  type Status,
  type Task,
  type TaskType,
} from './domain';
import { FAMILY, PARENT } from './fixtures';
import './game-time.css';

/** O app real pagina de 20 em 20; aqui a página é menor para acompanhar a altura do card ao lado. */
const pageSize = (route: Route) => (route === 'tasks' ? 4 : 8);

const CATEGORY_LABELS: Record<Category, string> = {
  CHORES: 'Tarefa doméstica',
  READING: 'Leitura',
  PHYSICAL: 'Atividade física',
  SCHOOL: 'Escola',
};
const TYPE_LABELS: Record<TaskType, string> = {
  PUBLIC: 'Pública — qualquer filho pode pegar',
  INDIVIDUAL: 'Individual — de um filho específico',
};
const STATUS_LABELS: Record<Status, string> = {
  AVAILABLE: 'Disponível',
  IN_PROGRESS: 'Em andamento',
  PENDING_APPROVAL: 'Aguardando aprovação',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
};
const options = (labels: Record<string, string>) =>
  Object.entries(labels).map(([value, label]) => ({ value, label }));

/** Título que recebe o foco quando a tela ou a lista muda. */
type FocusTarget = 'panel' | 'form' | 'list' | 'invalid';

interface ScreenProps {
  state: State;
  dispatch: Dispatch<Action>;
  /** Despacha e, depois de renderizar, leva o foco ao alvo. */
  act: (action: Action, focus: FocusTarget) => void;
}

/** Data local em ISO; só é chamada em resposta a um clique. */
function todayIso(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function GameTimePrototype(props: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(reducer, FAMILY, initialState);
  const rootRef = useRef<HTMLDivElement>(null);
  const focusRef = useRef<FocusTarget | null>(null);

  useEffect(() => {
    const target = focusRef.current;
    if (!target) return;
    focusRef.current = null;
    const selector = target === 'invalid' ? '[aria-invalid="true"]' : `[data-focus="${target}"]`;
    rootRef.current?.querySelector<HTMLElement>(selector)?.focus();
  }, [state]);

  const act = (action: Action, focus: FocusTarget) => {
    focusRef.current = focus;
    dispatch(action);
  };

  const { viewer, route, family } = state;
  const child = family.children.find(({ id }) => id === viewer) ?? null;
  const screen = { state, dispatch, act };

  return (
    <PrototypeShell {...props} onReset={() => dispatch({ type: 'reset', family: FAMILY })}>
      <div ref={rootRef} className="app-gametime">
        <div className="gt-aid" role="group" aria-labelledby="gt-aid-label">
          <span id="gt-aid-label">Atalho do protótipo, no lugar do login. Ver como:</span>
          <div className="gt-aid-options">
            {[null, ...childrenByName(family)].map((person) => (
              <button
                key={person?.id ?? 'parent'}
                type="button"
                aria-pressed={viewer === (person?.id ?? null)}
                onClick={() => dispatch({ type: 'view', viewer: person?.id ?? null })}
              >
                {person ? `${person.name} (filho)` : `${PARENT.name} (mãe)`}
              </button>
            ))}
          </div>
        </div>

        <div className="gt-header">
          <span className="gt-logo">GameTime</span>
        </div>

        <div className="gt-main" data-route={route} data-role={child ? 'child' : 'parent'}>
          <div className="gt-side">
            <Panel child={child} route={route} act={act} />
            {!child && route === 'dashboard' && <ChildrenList {...screen} />}
          </div>
          {child && <MyTasks {...screen} child={child} />}
          {!child && route === 'tasks' && <TaskForm {...screen} />}
          {!child && route === 'children' && <ChildForm {...screen} />}
          {!child && route === 'children' && <ChildrenList {...screen} />}
          {!child && route !== 'children' && <FamilyTasks {...screen} />}
        </div>
      </div>
    </PrototypeShell>
  );
}

/* ---------- Painel (DashboardPage) ---------- */

function Panel({
  child,
  route,
  act,
}: {
  child: Child | null;
  route: Route;
  act: ScreenProps['act'];
}) {
  const links: [Route, string][] = child
    ? [['my-tasks', 'Minhas tarefas']]
    : [
        ['children', 'Gerenciar filhos'],
        ['tasks', 'Tarefas'],
      ];

  return (
    <section className="gt-card gt-panel">
      <h2 className="gt-title" tabIndex={-1} data-focus="panel">
        Olá, {child?.name ?? PARENT.name}
      </h2>
      <p className="gt-subtitle">{child ? 'Filho' : 'Pai / Mãe'}</p>
      <dl className="gt-summary">
        <div>
          <dt>Saldo de jogo</dt>
          <dd className="gt-balance">{formatBalance(child?.balanceMinutes ?? 0)}</dd>
        </div>
        <div>
          <dt>{child ? 'Usuário' : 'E-mail'}</dt>
          <dd className={child ? 'gt-mono' : undefined}>{child?.username ?? PARENT.email}</dd>
        </div>
        <div>
          <dt>Família</dt>
          <dd className="gt-mono">{PARENT.familyId}</dd>
        </div>
      </dl>
      {child && (
        <p className="gt-note">
          Seu saldo cresce quando um responsável aprova as tarefas que você concluir.
        </p>
      )}
      <nav className="gt-actions" aria-label="Painel do GameTime">
        {links.map(([target, label]) => (
          <button
            key={target}
            type="button"
            className="gt-action"
            aria-current={route === target ? 'page' : undefined}
            onClick={() => act({ type: 'go', route: target }, child ? 'list' : 'form')}
          >
            {label}
          </button>
        ))}
      </nav>
    </section>
  );
}

/* ---------- Tarefas do responsável (TasksPage) ---------- */

function TaskForm({ state, dispatch, act }: ScreenProps) {
  const { taskForm: form, family } = state;
  const errors = errorsAt(state, 'task-form');
  const noChildren = family.children.length === 0;

  return (
    <section className="gt-card">
      <h2 className="gt-title" tabIndex={-1} data-focus="form">
        Tarefas
      </h2>
      <p className="gt-subtitle">Crie tarefas e defina quantos minutos de jogo elas valem.</p>
      <form
        className="gt-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          act({ type: 'createTask' }, 'invalid');
        }}
      >
        <Field
          label="Título"
          name="title"
          value={form.title}
          error={errors.title}
          onChange={(title) => dispatch({ type: 'editTask', patch: { title } })}
        />
        <Field
          label="Descrição (opcional)"
          name="description"
          value={form.description}
          error={errors.description}
          onChange={(description) => dispatch({ type: 'editTask', patch: { description } })}
        />
        <Field
          label="Categoria"
          name="category"
          value={form.category}
          options={options(CATEGORY_LABELS)}
          onChange={(value) =>
            dispatch({ type: 'editTask', patch: { category: value as Category } })
          }
        />
        <Field
          label="Tipo"
          name="type"
          value={form.type}
          options={options(TYPE_LABELS)}
          onChange={(value) => dispatch({ type: 'editTask', patch: { type: value as TaskType } })}
        />
        {form.type === 'INDIVIDUAL' && (
          <Field
            label="Filho"
            name="assigneeId"
            value={form.assigneeId}
            options={[
              { value: '', label: noChildren ? 'Nenhum filho cadastrado' : 'Escolha um filho' },
              ...childrenByName(family).map(({ id, name }) => ({ value: id, label: name })),
            ]}
            hint={
              noChildren ? 'Cadastre um filho antes de criar uma tarefa individual.' : undefined
            }
            onChange={(assigneeId) => dispatch({ type: 'editTask', patch: { assigneeId } })}
          />
        )}
        <Field
          label="Vale quantos minutos"
          name="rewardMinutes"
          type="number"
          value={form.rewardMinutes}
          error={errors.rewardMinutes}
          hint="Entre 1 e 1440 minutos."
          onChange={(rewardMinutes) => dispatch({ type: 'editTask', patch: { rewardMinutes } })}
        />
        <Message feedback={state.feedback} at="task-form" />
        <button type="submit" className="gt-button">
          Criar tarefa
        </button>
      </form>
    </section>
  );
}

function FamilyTasks({ state, dispatch, act }: ScreenProps) {
  const { family, route } = state;
  const { items, page, totalPages } = paginate(family.tasks, state);

  return (
    <section className="gt-card gt-tasks">
      <div className="gt-heading">
        <h3 tabIndex={-1} data-focus="list">
          Tarefas da família
        </h3>
        <InfoTip
          nome="Aprovação"
          texto="Status, saldo e lançamento no ledger são gravados na mesma transação. Aprovar duas vezes credita uma vez só, mesmo com requisições simultâneas."
        />
      </div>
      <Message feedback={state.feedback} at="list" />
      <ul className="gt-list">
        {items.map((task) => {
          const { assignment } = task;
          const assignee = family.children.find(({ id }) => id === assignment?.childId);
          return (
            <TaskItem
              key={task.id}
              task={task}
              meta={
                <>
                  <span className="gt-tag">
                    {task.type === 'PUBLIC' ? 'Pública' : 'Individual'}
                  </span>
                  <span>
                    {assignment && assignee
                      ? `${assignee.name} — ${STATUS_LABELS[assignment.status]}`
                      : 'Disponível para todos'}
                  </span>
                </>
              }
            >
              {assignment?.status === 'PENDING_APPROVAL' && (
                <div className="gt-review">
                  <button
                    type="button"
                    className="gt-button"
                    aria-label={`Aprovar: ${task.title}`}
                    onClick={() => act({ type: 'approve', taskId: task.id }, 'list')}
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    className="gt-button gt-secondary"
                    aria-label={`Rejeitar: ${task.title}`}
                    onClick={() => act({ type: 'reject', taskId: task.id }, 'list')}
                  >
                    Rejeitar
                  </button>
                </div>
              )}
            </TaskItem>
          );
        })}
      </ul>
      <Pager page={page} totalPages={totalPages} dispatch={dispatch} />
      {route !== 'dashboard' && <BackLink act={act}>Voltar ao painel</BackLink>}
    </section>
  );
}

/* ---------- Filhos (ChildrenPage) ---------- */

function ChildForm({ state, dispatch, act }: ScreenProps) {
  const { childForm: form } = state;
  const errors = errorsAt(state, 'child-form');

  return (
    <section className="gt-card">
      <h2 className="gt-title" tabIndex={-1} data-focus="form">
        Gerenciar filhos
      </h2>
      <p className="gt-subtitle">Cadastre um filho e entregue a ele o usuário e a senha.</p>
      <form
        className="gt-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          act({ type: 'createChild', today: todayIso() }, 'invalid');
        }}
      >
        <Field
          label="Nome"
          name="name"
          value={form.name}
          error={errors.name}
          onChange={(name) => dispatch({ type: 'editChild', patch: { name } })}
        />
        <Field
          label="Usuário"
          name="username"
          value={form.username}
          error={errors.username}
          hint="É com isso que o filho entra. Letras, números, ponto, hífen e sublinhado."
          onChange={(username) => dispatch({ type: 'editChild', patch: { username } })}
        />
        <Field
          label="Senha do filho"
          name="password"
          type="password"
          value={form.password}
          error={errors.password}
          hint="Mínimo de 6 caracteres."
          onChange={(password) => dispatch({ type: 'editChild', patch: { password } })}
        />
        <Field
          label="Data de nascimento"
          name="birthDate"
          type="date"
          value={form.birthDate}
          error={errors.birthDate}
          onChange={(birthDate) => dispatch({ type: 'editChild', patch: { birthDate } })}
        />
        <Message feedback={state.feedback} at="child-form" />
        <button type="submit" className="gt-button">
          Cadastrar filho
        </button>
      </form>
    </section>
  );
}

function ChildrenList({ state, act }: ScreenProps) {
  return (
    <section className="gt-card">
      <div className="gt-heading">
        <h3>Filhos da família</h3>
      </div>
      <ul className="gt-list">
        {childrenByName(state.family).map((child) => (
          <li key={child.id}>
            <div className="gt-child-name">
              <strong>{child.name}</strong> <span className="gt-mono">{child.username}</span>
            </div>
            <div className="gt-meta">
              <span>Nascimento: {formatBirthDate(child.birthDate)}</span>
              <span>Saldo: {formatBalance(child.balanceMinutes)}</span>
            </div>
          </li>
        ))}
      </ul>
      {state.route !== 'dashboard' && <BackLink act={act}>Voltar ao painel</BackLink>}
    </section>
  );
}

/* ---------- Tarefas do filho (MyTasksPage) ---------- */

function MyTasks({ state, dispatch, act, child }: ScreenProps & { child: Child }) {
  const { items, page, totalPages } = paginate(openTasksFor(state.family, child.id), state);

  return (
    <section className="gt-card gt-tasks">
      <div className="gt-heading">
        <h2 className="gt-title" tabIndex={-1} data-focus="list">
          Minhas tarefas
        </h2>
        <InfoTip
          nome="Pegar tarefa"
          texto="O backend trava a linha da tarefa no banco enquanto o filho a pega. Se dois irmãos clicarem juntos, só o primeiro fica com ela."
        />
      </div>
      <p className="gt-subtitle">Pegue uma tarefa, faça e marque como concluída.</p>
      <Message feedback={state.feedback} at="list" />
      {items.length === 0 && <p className="gt-empty">Nenhuma tarefa para você agora.</p>}
      <ul className="gt-list">
        {items.map((task) => {
          const claimed = task.assignment !== null;
          return (
            <TaskItem
              key={task.id}
              task={task}
              meta={
                task.assignment?.status === 'IN_PROGRESS' && (
                  <span className="gt-tag">Você pegou</span>
                )
              }
            >
              {/* A key evita que um clique duplo em "Pegar" já conclua a tarefa. */}
              <button
                key={claimed ? 'complete' : 'claim'}
                type="button"
                className="gt-button"
                aria-label={`${claimed ? 'Concluir' : 'Pegar tarefa'}: ${task.title}`}
                onClick={() =>
                  act({ type: claimed ? 'complete' : 'claim', taskId: task.id }, 'list')
                }
              >
                {claimed ? 'Concluir' : 'Pegar tarefa'}
              </button>
            </TaskItem>
          );
        })}
      </ul>
      <Pager page={page} totalPages={totalPages} dispatch={dispatch} />
      {state.route !== 'dashboard' && <BackLink act={act}>Voltar ao meu painel</BackLink>}
    </section>
  );
}

/* ---------- Peças comuns ---------- */

function errorsAt({ feedback }: State, at: Feedback['at']) {
  return feedback?.at === at ? feedback.fieldErrors : {};
}

function paginate(tasks: Task[], { page: requested, route }: State) {
  const size = pageSize(route);
  const totalPages = Math.ceil(tasks.length / size);
  const page = Math.max(0, Math.min(requested, totalPages - 1));
  return { items: tasks.slice(page * size, (page + 1) * size), page, totalPages };
}

function TaskItem({ task, meta, children }: { task: Task; meta: ReactNode; children: ReactNode }) {
  return (
    <li>
      <div className="gt-task-head">
        <strong>{task.title}</strong>
        <span className="gt-reward">{formatReward(task.rewardMinutes)}</span>
      </div>
      {task.description && <p className="gt-description">{task.description}</p>}
      <div className="gt-meta">
        <span className="gt-tag">{CATEGORY_LABELS[task.category]}</span>
        {meta}
      </div>
      {children}
    </li>
  );
}

function Message({ feedback, at }: { feedback: Feedback | null; at: Feedback['at'] }) {
  return (
    <div className="gt-live" aria-live="polite">
      {feedback?.at === at && (
        <p className={feedback.ok ? 'gt-success' : 'gt-error'}>{feedback.text}</p>
      )}
    </div>
  );
}

function BackLink({ act, children }: { act: ScreenProps['act']; children: string }) {
  return (
    <p className="gt-switch">
      <button
        type="button"
        className="gt-link"
        onClick={() => act({ type: 'go', route: 'dashboard' }, 'panel')}
      >
        {children}
      </button>
    </p>
  );
}

interface PagerProps {
  page: number;
  totalPages: number;
  dispatch: Dispatch<Action>;
}

function Pager({ page, totalPages, dispatch }: PagerProps) {
  if (totalPages <= 1) return null;
  const step = (label: string, target: number) => (
    <button
      type="button"
      className="gt-button gt-secondary"
      disabled={target < 0 || target >= totalPages}
      onClick={() => dispatch({ type: 'page', page: target })}
    >
      {label}
    </button>
  );
  return (
    <div className="gt-pager">
      {step('Anterior', page - 1)}
      <span>
        Página {page + 1} de {totalPages}
      </span>
      {step('Próxima', page + 1)}
    </div>
  );
}

interface FieldProps {
  label: string;
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: 'text' | 'number' | 'password' | 'date';
  options?: { value: string; label: string }[];
  error?: string;
  hint?: string;
}

function Field({ label, name, value, onChange, type = 'text', options, error, hint }: FieldProps) {
  const id = `gt-field-${name}`;
  const help = error ?? hint;
  const shared = {
    id,
    name,
    value,
    'aria-invalid': error ? true : undefined,
    'aria-describedby': help ? `${id}-help` : undefined,
  };
  return (
    <div className="gt-field">
      <label htmlFor={id}>{label}</label>
      {options ? (
        <select {...shared} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...shared}
          type={type}
          autoComplete={type === 'password' ? 'new-password' : 'off'}
          {...(type === 'number' && { min: 1, max: 1440 })}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
      {help && (
        <span id={`${id}-help`} className={error ? 'gt-field-error' : 'gt-field-hint'}>
          {help}
        </span>
      )}
    </div>
  );
}
