import {
  useEffect,
  useId,
  useRef,
  useState,
  type Dispatch,
  type SubmitEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { formatBRL } from '../../lib/money';
import {
  nomeDe,
  resumoCaixa,
  ROTULO_TIPO,
  totalDe,
  trocoDe,
  type Acao,
  type Caixa,
  type Comanda,
  type Metodo,
  type TipoComanda,
  type TipoMovimento,
} from './domain';
import { Icone, type NomeIcone } from './icons';

const FOCAVEL = 'button:not(:disabled), input, textarea';

/** Modal dentro da moldura: prende o foco, fecha com Esc e devolve o foco a quem o abriu. */
function Dialogo({
  titulo,
  className = '',
  onClose,
  children,
}: {
  titulo: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const caixa = ref.current;
    const origem = document.activeElement as HTMLElement | null;
    const app = caixa?.closest('.app-dipdv')?.querySelector<HTMLElement>('.dp-principal');
    (caixa?.querySelector<HTMLElement>('[data-foco]') ?? caixa)?.focus();
    return () => {
      if (origem?.isConnected && origem !== document.body) origem.focus({ preventScroll: true });
      else app?.focus({ preventScroll: true });
    };
  }, []);

  const aoTeclar = (event: KeyboardEvent) => {
    event.stopPropagation();
    if (event.key === 'Escape') onClose();
    if (event.key !== 'Tab') return;
    const alvos = [...(ref.current?.querySelectorAll<HTMLElement>(FOCAVEL) ?? [])];
    const ponta = event.shiftKey ? alvos[0] : alvos.at(-1);
    if (document.activeElement === ponta || document.activeElement === ref.current) {
      event.preventDefault();
      (event.shiftKey ? alvos.at(-1) : alvos[0])?.focus();
    }
  };

  return (
    <div
      className="dp-veu"
      onKeyDown={aoTeclar}
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
        className={`dp-dialogo ${className}`}
      >
        {children}
      </div>
    </div>
  );
}

export function Confirmar({
  titulo,
  texto,
  onConfirm,
  onClose,
}: {
  titulo: string;
  texto: string;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Dialogo titulo={titulo} className="dp-confirmar" onClose={onClose}>
      <h3>{titulo}</h3>
      <p>{texto}</p>
      <div className="dp-acoes">
        <button type="button" className="dp-btn" data-foco onClick={onClose}>
          Cancelar
        </button>
        <button type="button" className="dp-btn dp-btn--perigo" onClick={onConfirm}>
          Confirmar
        </button>
      </div>
    </Dialogo>
  );
}

/** Campo de dinheiro: só dígitos, lidos como centavos. */
function CampoValor({
  rotulo,
  valor,
  onChange,
  grande,
}: {
  rotulo: string;
  valor: number;
  onChange: (centavos: number) => void;
  grande?: boolean;
}) {
  return (
    <label className={grande ? 'dp-campo dp-campo--grande' : 'dp-campo'}>
      <span className={grande ? 'dp-rotulo' : undefined}>{rotulo}</span>
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="R$ 0,00"
        className="dp-num"
        data-foco
        value={valor ? formatBRL(valor) : ''}
        onChange={(event) => onChange(Number(event.target.value.replace(/\D/g, '').slice(0, 8)))}
      />
    </label>
  );
}

const TIPOS: readonly [TipoComanda, NomeIcone][] = [
  ['TABLE', 'mesa'],
  ['COUNTER', 'balcao'],
  ['DELIVERY', 'delivery'],
];

interface Props {
  dispatch: Dispatch<Acao>;
  onClose: () => void;
}

export function NovaComanda({ erro, dispatch, onClose }: Props & { erro?: string }) {
  const [nome, setNome] = useState('');
  const [tipo, setTipo] = useState<TipoComanda | null>(null);
  const ajuda = useId();

  const criar = (event: SubmitEvent) => {
    event.preventDefault();
    dispatch({ type: 'criar', nome, tipo });
  };

  return (
    <Dialogo titulo="Nova comanda" className="dp-simples" onClose={onClose}>
      <header>
        <h3>Nova comanda</h3>
        <p>Crie uma nova comanda para começar a atender</p>
      </header>
      <form onSubmit={criar}>
        <label className="dp-campo">
          <span>Identificador (opcional)</span>
          <input
            type="text"
            maxLength={40}
            autoComplete="off"
            placeholder="Ex: Mesa 5, balcão"
            data-foco
            aria-describedby={ajuda}
            value={nome}
            onChange={(event) => setNome(event.target.value)}
          />
          <small id={ajuda}>Use para diferenciar comandas durante o turno</small>
        </label>
        <fieldset>
          <legend>Tipo de comanda (opcional)</legend>
          <div className="dp-chips">
            {TIPOS.map(([chave, icone]) => (
              <button
                key={chave}
                type="button"
                className="dp-chip dp-chip--tipo"
                aria-pressed={tipo === chave}
                onClick={() => setTipo(tipo === chave ? null : chave)}
              >
                <Icone nome={icone} size={14} />
                {ROTULO_TIPO[chave]}
              </button>
            ))}
          </div>
        </fieldset>
        {erro && (
          <p role="alert" className="dp-erro">
            {erro}
          </p>
        )}
        <div className="dp-acoes dp-acoes--iguais">
          <button type="button" className="dp-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="dp-btn dp-btn--primario">
            Criar comanda
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

const METODOS: readonly [Metodo | 'CARD', string, NomeIcone][] = [
  ['PIX', 'PIX', 'pix'],
  ['CASH', 'Dinheiro', 'dinheiro'],
  ['CARD', 'Cartão', 'cartao'],
];

export function Pagamento({ comanda, dispatch, onClose }: Props & { comanda: Comanda }) {
  const [metodo, setMetodo] = useState<Metodo>('PIX');
  const [recebido, setRecebido] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const total = totalDe(comanda);
  const troco = metodo === 'CASH' ? trocoDe(total, recebido) : 0;

  return (
    <>
      <Dialogo titulo="Fechar comanda" className="dp-pagar" onClose={onClose}>
        <header>
          <p className="dp-rotulo">Fechar comanda</p>
          <h3>{nomeDe(comanda)}</h3>
          <button type="button" className="dp-x" aria-label="Fechar" onClick={onClose}>
            <Icone nome="fechar" />
          </button>
        </header>
        <div className="dp-receber">
          <p>Total a receber</p>
          <strong className="dp-num">{formatBRL(total)}</strong>
          <p>
            <span>Subtotal: {formatBRL(total)}</span>
            <span>Serviço: —</span>
          </p>
        </div>
        <div className="dp-pagar-corpo">
          <div role="group" aria-label="Método de pagamento">
            <p className="dp-rotulo">Método de pagamento</p>
            <div className="dp-metodos">
              {METODOS.map(([chave, rotulo, icone]) => (
                <button
                  key={chave}
                  type="button"
                  data-foco={chave === 'PIX' || undefined}
                  aria-pressed={metodo === chave}
                  disabled={chave === 'CARD'}
                  onClick={() => chave !== 'CARD' && setMetodo(chave)}
                >
                  <Icone nome={icone} size={22} />
                  {rotulo}
                </button>
              ))}
            </div>
          </div>
          {metodo === 'CASH' && (
            <div>
              <CampoValor grande rotulo="Valor recebido" valor={recebido} onChange={setRecebido} />
              <div role="status">
                {troco !== null && troco > 0 && (
                  <p className="dp-troco">
                    Troco <strong className="dp-num">{formatBRL(troco)}</strong>
                  </p>
                )}
              </div>
            </div>
          )}
          <div className="dp-acoes dp-acoes--pagar">
            <button type="button" className="dp-btn" disabled title="Fora deste protótipo">
              <Icone nome="imprimir" />
              Pré-conta
            </button>
            <button
              type="button"
              className="dp-btn dp-btn--primario"
              disabled={troco === null}
              onClick={() => setConfirmando(true)}
            >
              <Icone nome="ok" />
              Confirmar pagamento
            </button>
          </div>
        </div>
      </Dialogo>
      {confirmando && (
        <Confirmar
          titulo="Confirmar pagamento"
          texto="O pagamento será processado e não poderá ser desfeito. Deseja continuar?"
          onConfirm={() => dispatch({ type: 'pagar', metodo, recebido })}
          onClose={() => setConfirmando(false)}
        />
      )}
    </>
  );
}

export function NovoMovimento({ tipo, dispatch, onClose }: Props & { tipo: TipoMovimento }) {
  const [valor, setValor] = useState(0);
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState('');
  const titulo = tipo === 'SUPPLY' ? 'Suprimento' : 'Sangria';

  const registrar = (event: SubmitEvent) => {
    event.preventDefault();
    if (valor <= 0) setErro('Valor deve ser maior que zero');
    else if (!descricao.trim()) setErro('Descrição é obrigatória');
    else dispatch({ type: 'movimento', tipo, valor, descricao });
  };

  return (
    <Dialogo titulo={titulo} className="dp-simples" onClose={onClose}>
      <header>
        <h3>{titulo}</h3>
        <p>Registre uma movimentação no caixa</p>
      </header>
      <form onSubmit={registrar} onChange={() => setErro('')}>
        <CampoValor rotulo="Valor" valor={valor} onChange={setValor} />
        <label className="dp-campo">
          <span>Descrição</span>
          <textarea
            maxLength={80}
            rows={3}
            value={descricao}
            onChange={(event) => setDescricao(event.target.value)}
          />
        </label>
        {erro && (
          <p role="alert" className="dp-erro">
            {erro}
          </p>
        )}
        <div className="dp-acoes">
          <button type="button" className="dp-btn" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" className="dp-btn dp-btn--tinta">
            Registrar {titulo.toLowerCase()}
          </button>
        </div>
      </form>
    </Dialogo>
  );
}

export function FecharCaixa({
  caixa,
  comandas,
  dispatch,
  onClose,
}: Props & { caixa: Caixa; comandas: readonly Comanda[] }) {
  const [conferido, setConferido] = useState(0);
  const [confirmando, setConfirmando] = useState(false);
  const { esperado } = resumoCaixa(caixa);
  const diferenca = conferido - esperado;
  const pendentes = comandas.length > 0;

  return (
    <>
      <Dialogo titulo="Fechar caixa" className="dp-simples" onClose={onClose}>
        <header>
          <h3>Fechar caixa</h3>
          {!pendentes && <p>Valor esperado: {formatBRL(esperado)}</p>}
        </header>
        {pendentes ? (
          <div className="dp-corpo">
            <div className="dp-pendentes">
              <Icone nome="alerta" size={20} />
              <p>
                <strong>Existem {comandas.length} comanda(s) aberta(s)</strong>
                Feche ou pague todas as comandas antes de fechar o caixa.
              </p>
            </div>
            <ul>
              {comandas.map((comanda) => (
                <li key={comanda.id}>{nomeDe(comanda)}</li>
              ))}
            </ul>
            <div className="dp-acoes">
              <button type="button" className="dp-btn" data-foco onClick={onClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="dp-btn dp-btn--primario"
                onClick={() =>
                  dispatch({ type: 'ui', mudar: { tela: 'comandas', tipo: null, dialogo: null } })
                }
              >
                Ver comandas
              </button>
            </div>
          </div>
        ) : (
          <div className="dp-corpo">
            <CampoValor rotulo="Valor físico conferido" valor={conferido} onChange={setConferido} />
            <p role="status" className="dp-diferenca" data-falta={diferenca < 0}>
              Diferença: {formatBRL(diferenca)}
            </p>
            <div className="dp-acoes">
              <button type="button" className="dp-btn" onClick={onClose}>
                Cancelar
              </button>
              <button
                type="button"
                className="dp-btn dp-btn--perigo"
                onClick={() => setConfirmando(true)}
              >
                Confirmar fechamento
              </button>
            </div>
          </div>
        )}
      </Dialogo>
      {confirmando && (
        <Confirmar
          titulo="Fechar caixa"
          texto="Esta ação é irreversível. Confirme apenas após conferir o valor físico do caixa."
          onConfirm={() => dispatch({ type: 'fechar-caixa' })}
          onClose={() => setConfirmando(false)}
        />
      )}
    </>
  );
}

export function AbrirCaixa({ dispatch, onClose }: Props) {
  const [abertura, setAbertura] = useState(0);
  return (
    <Dialogo titulo="Caixa" className="dp-gaveta" onClose={onClose}>
      <header>
        <h3>Caixa</h3>
        <p>Nenhum caixa aberto</p>
        <button type="button" className="dp-x" aria-label="Fechar" onClick={onClose}>
          <Icone nome="fechar" />
        </button>
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          dispatch({ type: 'abrir-caixa', abertura });
        }}
      >
        <CampoValor rotulo="Fundo de caixa" valor={abertura} onChange={setAbertura} />
        <button type="submit" className="dp-btn dp-btn--primario">
          Abrir caixa
        </button>
      </form>
    </Dialogo>
  );
}
