import { useEffect, useReducer, useRef, useState } from 'react';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { Consignacoes, Detalhe } from './Consignacoes';
import { livrariaReducer, type Tela } from './domain';
import { EMAIL_FICTICIO, INITIAL_LIVRARIA } from './fixtures';
import type { TRACOS } from './icones';
import { Painel } from './Painel';
import { Pdv } from './Pdv';
import { Stands } from './Stands';
import { Icone, type TelaProps } from './ui';
import './livraria-missional.css';

type ItemMenu = [
  rotulo: string,
  icone: keyof typeof TRACOS,
  tela?: Exclude<Tela['nome'], 'consignacao'>,
];

/** Mesmo menu do sistema real para o papel de administrador. Sem `tela`, fica fora do protótipo. */
const MENU: readonly (readonly [string, readonly ItemMenu[]])[] = [
  [
    'Geral',
    [
      ['Painel', 'painel', 'painel'],
      ['Catálogo', 'livro'],
      ['Pacotes', 'pacote'],
      ['Relatórios', 'grafico'],
    ],
  ],
  [
    'Operações',
    [
      ['Consignações', 'pacote', 'consignacoes'],
      ['Stands', 'stand', 'stands'],
      ['PDV / Caixa', 'carrinho', 'pdv'],
    ],
  ],
  [
    'Cadastros',
    [
      ['Igrejas', 'igreja'],
      ['Fornecedores', 'predio'],
      ['Usuários', 'pessoas'],
      ['Vínculos', 'elo'],
    ],
  ],
  [
    'Sistema',
    [
      ['Auditoria', 'prancheta'],
      ['Configurações', 'engrenagem'],
    ],
  ],
];

function App({ state, dispatch }: TelaProps) {
  const [menu, setMenu] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const principal = useRef<HTMLDivElement>(null);
  const abrirMenu = useRef<HTMLButtonElement>(null);
  const { tela, aviso } = state;
  const chave = tela.nome === 'consignacao' ? tela.id : tela.nome;
  const chaveAnterior = useRef(chave);
  const ativa = tela.nome === 'consignacao' ? 'consignacoes' : tela.nome;

  // Troca de tela: volta ao topo e leva o foco ao título, como uma página nova.
  useEffect(() => {
    if (chaveAnterior.current === chave) return;
    chaveAnterior.current = chave;
    if (principal.current) principal.current.scrollTop = 0;
    if (raiz.current && raiz.current.getBoundingClientRect().top < 0) {
      raiz.current.scrollIntoView({ block: 'start' });
    }
    raiz.current?.querySelector<HTMLElement>('[data-titulo-tela]')?.focus({ preventScroll: true });
  }, [chave]);

  // Aviso novo no alto do conteúdo: mostra, se a rolagem o deixou de fora.
  useEffect(() => {
    if (!aviso || !raiz.current) return;
    if (principal.current) principal.current.scrollTop = 0;
    if (raiz.current.getBoundingClientRect().top < 0) {
      raiz.current.scrollIntoView({ block: 'start' });
    }
  }, [aviso]);

  useEffect(() => {
    if (menu) raiz.current?.querySelector<HTMLElement>('nav [aria-current]')?.focus();
  }, [menu]);

  const fecharMenu = () => {
    setMenu(false);
    abrirMenu.current?.focus({ preventScroll: true });
  };
  const props: TelaProps = { state, dispatch };

  return (
    <div className="app-livraria" ref={raiz}>
      {menu && <div className="lm-cortina" onClick={fecharMenu} aria-hidden="true" />}
      <div
        className="lm-lateral"
        data-aberta={menu}
        onKeyDown={(event) => event.key === 'Escape' && menu && fecharMenu()}
      >
        <div className="lm-marca">
          <span aria-hidden="true">LM</span>
          <div>
            <p>Livraria Missional</p>
            <p>Painel admin</p>
          </div>
        </div>
        <nav aria-label="Menu do sistema">
          {MENU.map(([secao, itens]) => (
            <div key={secao}>
              <p>{secao}</p>
              <ul>
                {itens.map(([rotulo, icone, nome]) => (
                  <li key={rotulo}>
                    {nome ? (
                      <button
                        type="button"
                        aria-current={ativa === nome ? 'page' : undefined}
                        onClick={() => {
                          setMenu(false);
                          dispatch({ type: 'navegar', tela: { nome } });
                        }}
                      >
                        <Icone nome={icone} />
                        {rotulo}
                      </button>
                    ) : (
                      <span role="link" aria-disabled="true" title="Fora deste protótipo">
                        <Icone nome={icone} />
                        {rotulo}
                        <span className="sr-only"> (fora deste protótipo)</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
        <div className="lm-conta-usuario">
          <span className="lm-avatar" aria-hidden="true">
            A
          </span>
          <div>
            <p>Admin</p>
            <p>{EMAIL_FICTICIO}</p>
          </div>
        </div>
      </div>

      <div className="lm-principal" ref={principal}>
        <div className="lm-faixa">
          <button
            ref={abrirMenu}
            type="button"
            className="lm-so-icone lm-abrir-menu"
            aria-label="Abrir menu"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Icone nome="menu" tamanho={20} />
          </button>
          <span>Livraria Missional</span>
        </div>
        <div className={tela.nome === 'painel' ? undefined : 'lm-pagina'}>
          <div role="status" className="lm-aviso-regiao">
            {aviso && (
              <div className="lm-aviso">
                <Icone nome="certo" tamanho={16} />
                <span>{aviso.texto}</span>
                {aviso.consignacaoId && (
                  <button
                    type="button"
                    className="lm-link"
                    onClick={() =>
                      dispatch({
                        type: 'navegar',
                        tela: { nome: 'consignacao', id: aviso.consignacaoId ?? '' },
                      })
                    }
                  >
                    Abrir consignação
                  </button>
                )}
                <button
                  type="button"
                  className="lm-so-icone"
                  aria-label="Dispensar aviso"
                  onClick={() => dispatch({ type: 'dispensarAviso' })}
                >
                  <Icone nome="fechar" tamanho={16} />
                </button>
              </div>
            )}
          </div>
          {tela.nome === 'painel' && <Painel {...props} />}
          {tela.nome === 'stands' && <Stands {...props} />}
          {tela.nome === 'consignacoes' && <Consignacoes {...props} />}
          {tela.nome === 'consignacao' && <Detalhe key={tela.id} id={tela.id} {...props} />}
          {tela.nome === 'pdv' && <Pdv {...props} />}
        </div>
      </div>
    </div>
  );
}

/** Protótipo da Livraria Missional: painel, stands, PDV e consignação da transferência ao acerto. */
export function LivrariaPrototype(props: PrototypeNoticeProps) {
  const [state, dispatch] = useReducer(livrariaReducer, INITIAL_LIVRARIA);
  const [rodada, setRodada] = useState(0); // "Reiniciar" também descarta filtros e janelas abertas
  return (
    <PrototypeShell
      {...props}
      onReset={() => {
        dispatch({ type: 'reset' });
        setRodada((atual) => atual + 1);
      }}
    >
      <App key={rodada} state={state} dispatch={dispatch} />
    </PrototypeShell>
  );
}
