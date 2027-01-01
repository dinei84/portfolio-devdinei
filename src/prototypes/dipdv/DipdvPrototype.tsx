import '@fontsource-variable/plus-jakarta-sans/wght.css';
import './dipdv.css';
import { useEffect, useReducer, useRef, type KeyboardEvent } from 'react';
import type { PrototypeNoticeProps } from '../../components/PrototypeNotice';
import { PrototypeShell } from '../PrototypeShell';
import { TelaCaixa } from './CaixaScreen';
import { TelaComandas } from './ComandasScreen';
import {
  AbrirCaixa,
  Confirmar,
  FecharCaixa,
  NovaComanda,
  NovoMovimento,
  Pagamento,
} from './dialogs';
import {
  comandaAtiva,
  ESTADO_INICIAL,
  nomeDe,
  reducer,
  type Acao,
  type Estado,
  type Tela,
} from './domain';
import { LOJA, USUARIO } from './fixtures';
import { Icone, type NomeIcone } from './icons';
import { Abas, Folha, TelaPdv } from './PdvScreen';

/** Relatórios e Gestão existem no app, mas ficaram fora do protótipo: aparecem inativos. */
const MENU: readonly {
  id: Tela | 'relatorios' | 'gestao';
  rotulo: string;
  icone: NomeIcone;
  ativo: boolean;
}[] = [
  { id: 'pdv', rotulo: 'PDV', icone: 'store', ativo: true },
  { id: 'comandas', rotulo: 'Comandas', icone: 'comandas', ativo: true },
  { id: 'caixa', rotulo: 'Caixa', icone: 'caixa', ativo: true },
  { id: 'relatorios', rotulo: 'Relatórios', icone: 'relatorios', ativo: false },
  { id: 'gestao', rotulo: 'Gestão', icone: 'gestao', ativo: false },
];

const DURACAO_AVISO = { sucesso: 2400, alerta: 5000 };

export function DipdvPrototype(props: PrototypeNoticeProps) {
  const [estado, dispatch] = useReducer(reducer, ESTADO_INICIAL);
  const raizRef = useRef<HTMLDivElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const telaAnterior = useRef(estado.tela);
  const { aviso, tela, dialogo, caixa } = estado;

  useEffect(() => {
    if (!aviso) return;
    const espera = setTimeout(
      () => dispatch({ type: 'dispensar-aviso', id: aviso.id }),
      DURACAO_AVISO[aviso.tipo],
    );
    return () => clearTimeout(espera);
  }, [aviso]);

  // Tela nova começa do alto, e o foco não se perde se o botão usado sumiu.
  useEffect(() => {
    if (telaAnterior.current === tela) return;
    telaAnterior.current = tela;
    const raiz = raizRef.current;
    if (!raiz) return;
    if (document.activeElement === document.body) {
      raiz.querySelector<HTMLElement>('.dp-principal')?.focus({ preventScroll: true });
    }
    if (raiz.getBoundingClientRect().top < 0) raiz.scrollIntoView?.({ block: 'start' });
  }, [tela]);

  /** Atalhos do app, só com o foco dentro do protótipo. */
  const aoTeclar = (event: KeyboardEvent) => {
    if (dialogo || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && estado.busca) dispatch({ type: 'ui', mudar: { busca: '' } });
    if ((event.target as HTMLElement).tagName === 'INPUT' || tela !== 'pdv') return;
    if (event.key === '/') {
      event.preventDefault();
      buscaRef.current?.focus();
    } else if (event.key.toLowerCase() === 'n' && caixa) {
      event.preventDefault();
      dispatch({ type: 'ui', mudar: { dialogo: { nome: 'nova' } } });
    } else if (event.key === 'F8' && comandaAtiva(estado)?.itens.length) {
      event.preventDefault();
      dispatch({ type: 'ui', mudar: { dialogo: { nome: 'pagar' } } });
    }
  };

  const irPara = (destino: Tela) => dispatch({ type: 'ui', mudar: { tela: destino } });
  const comFolha = tela === 'pdv' && caixa && estado.comandas.length > 0;

  return (
    <PrototypeShell {...props} onReset={() => dispatch({ type: 'reset' })}>
      <div
        ref={raizRef}
        className="app-dipdv"
        data-recolhido={estado.menuRecolhido}
        onKeyDown={aoTeclar}
      >
        <aside className="dp-lateral">
          <button
            type="button"
            className="dp-recolher"
            aria-label={estado.menuRecolhido ? 'Expandir menu' : 'Recolher menu'}
            onClick={() =>
              dispatch({ type: 'ui', mudar: { menuRecolhido: !estado.menuRecolhido } })
            }
          >
            <Icone nome={estado.menuRecolhido ? 'direita' : 'esquerda'} size={12} />
          </button>
          <div className="dp-marca">
            <span aria-hidden="true">Di</span>
            <p>
              <strong>DiPDV</strong>
              {LOJA}
            </p>
          </div>
          <p className="dp-status" data-aberto={!!caixa}>
            <i />
            Caixa · {caixa ? `Aberto · ${caixa.abertoAs}` : 'Fechado'}
          </p>
          <nav aria-label="Menu do DiPDV">
            {MENU.map(({ id, rotulo, icone, ativo }) => (
              <button
                key={id}
                type="button"
                disabled={!ativo}
                aria-label={
                  !ativo
                    ? `${rotulo} Fora da demo`
                    : id === 'comandas' && estado.comandas.length > 0
                      ? `${rotulo} ${estado.comandas.length}`
                      : rotulo
                }
                aria-current={tela === id ? 'page' : undefined}
                onClick={() => ativo && irPara(id as Tela)}
              >
                <Icone nome={icone} size={18} />
                <span>{rotulo}</span> {!ativo && <small>Fora da demo</small>}
                {id === 'comandas' && estado.comandas.length > 0 && <b>{estado.comandas.length}</b>}
              </button>
            ))}
          </nav>
          <div className="dp-usuario">
            <span aria-hidden="true">{USUARIO.nome[0]}</span>
            <p>
              <strong>{USUARIO.nome}</strong>
              {USUARIO.papel}
            </p>
          </div>
        </aside>

        <p className="dp-barra-app">{MENU.find(({ id }) => id === tela)?.rotulo}</p>

        <section key={tela} className="dp-principal" tabIndex={-1} aria-label="Tela do DiPDV">
          {tela === 'pdv' && <TelaPdv estado={estado} dispatch={dispatch} buscaRef={buscaRef} />}
          {tela === 'comandas' && <TelaComandas estado={estado} dispatch={dispatch} />}
          {tela === 'caixa' && <TelaCaixa caixa={caixa} dispatch={dispatch} />}
        </section>

        <div className="dp-doca">
          {comFolha && (
            <div className="dp-doca-comanda" role="region" aria-label="Comanda no rodapé">
              <Abas estado={estado} dispatch={dispatch} />
              <Folha estado={estado} dispatch={dispatch} />
            </div>
          )}
          <nav className="dp-guias" aria-label="Guias do DiPDV">
            {MENU.map(({ id, rotulo, icone, ativo }) => (
              <button
                key={id}
                type="button"
                disabled={!ativo}
                aria-current={tela === id ? 'page' : undefined}
                onClick={() => ativo && irPara(id as Tela)}
              >
                <Icone nome={icone} size={22} stroke={tela === id ? 2.5 : 2} />
                {rotulo}
              </button>
            ))}
          </nav>
          <div className="dp-avisos" role="status">
            {aviso && (
              <p key={aviso.id} data-tipo={aviso.tipo}>
                <Icone nome={aviso.tipo} size={15} />
                {aviso.texto}
              </p>
            )}
          </div>
        </div>

        <Modal estado={estado} dispatch={dispatch} />
      </div>
    </PrototypeShell>
  );
}

function Modal({ estado, dispatch }: { estado: Estado; dispatch: (acao: Acao) => void }) {
  const { dialogo, caixa, comandas } = estado;
  if (!dialogo) return null;
  const comum = {
    dispatch,
    onClose: () => dispatch({ type: 'ui', mudar: { dialogo: null } }),
  };

  switch (dialogo.nome) {
    case 'nova':
      return <NovaComanda {...comum} erro={dialogo.erro} />;
    case 'pagar': {
      const comanda = comandaAtiva(estado);
      return comanda && <Pagamento {...comum} comanda={comanda} />;
    }
    case 'cancelar': {
      const comanda = comandas.find(({ id }) => id === dialogo.comanda);
      return (
        comanda && (
          <Confirmar
            titulo="Cancelar comanda"
            texto={`Cancelar comanda ${nomeDe(comanda)}? Esta ação não pode ser desfeita.`}
            onConfirm={() => dispatch({ type: 'cancelar', comanda: comanda.id })}
            onClose={comum.onClose}
          />
        )
      );
    }
    case 'movimento':
      return <NovoMovimento {...comum} tipo={dialogo.tipo} />;
    case 'fechar-caixa':
      return caixa && <FecharCaixa {...comum} caixa={caixa} comandas={comandas} />;
    case 'abrir-caixa':
      return <AbrirCaixa {...comum} />;
  }
}
