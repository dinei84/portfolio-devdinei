import { useId, useState, type Dispatch } from 'react';
import { formatBRL, toCents } from '../../lib/money';
import {
  carregadoKg,
  CENTROS,
  EMISSORES,
  formatTon,
  parseReais,
  parseTon,
  saldoDisponivelKg,
  type Acao,
  type CentroCusto,
  type Dados,
  type DadosCarregamento,
  type DadosFrete,
} from './domain';
import { carregamentoExemplo, FRETE_VAZIO } from './fixtures';
import { Cabecalho, Secao } from './partes';

interface CampoProps {
  rotulo: string;
  valor: string;
  onChange?: (valor: string) => void;
  onBlur?: () => void;
  tipo?: 'text' | 'date' | 'number';
  obrigatorio?: boolean;
  largo?: boolean;
  dica?: string;
  opcoes?: readonly (readonly [string, string])[];
}

function Campo(p: CampoProps) {
  const id = useId();
  const comum = { id, className: 'erp-campo', value: p.valor, required: p.obrigatorio };
  return (
    <div className={p.largo ? 'erp-grupo erp-grupo-largo' : 'erp-grupo'}>
      <label htmlFor={id}>{p.rotulo}</label>
      {p.opcoes ? (
        <select {...comum} onChange={(e) => p.onChange?.(e.target.value)}>
          {p.opcoes.map(([valor, nome]) => (
            <option key={valor} value={valor}>
              {nome}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...comum}
          type={p.tipo ?? 'text'}
          readOnly={!p.onChange}
          onChange={(e) => p.onChange?.(e.target.value)}
          onBlur={p.onBlur}
          aria-describedby={p.dica ? `${id}-dica` : undefined}
          {...(p.tipo === 'number' ? { step: '0.01', min: '0' } : {})}
        />
      )}
      {p.dica && (
        <p id={`${id}-dica`} className="erp-dica">
          {p.dica}
        </p>
      )}
    </div>
  );
}

function Acoes(p: { salvar: string; voltar: string; onVoltar: () => void }) {
  return (
    <div className="erp-form-acoes">
      <button type="submit" className="erp-btn erp-btn-primario">
        {p.salvar}
      </button>
      <button type="button" className="erp-btn erp-btn-cinza" onClick={p.onVoltar}>
        <span aria-hidden="true">←</span>
        {p.voltar}
      </button>
    </div>
  );
}

const decimal = (centavos: number) => (centavos ? (centavos / 100).toFixed(2) : '');
const limparPeso = (texto: string) => texto.replace(/[^\d.,]/g, '');

export function FormCarregamento(props: {
  dados: Dados;
  freteId: number;
  carregamentoId?: number;
  dispatch: Dispatch<Acao>;
}) {
  const { dados, freteId, carregamentoId, dispatch } = props;
  const frete = dados.fretes.find((f) => f.id === freteId);
  const atual = dados.carregamentos.find((c) => c.id === carregamentoId);
  const [form, setForm] = useState<DadosCarregamento>(() => atual ?? carregamentoExemplo(frete));
  const [peso, setPeso] = useState(atual ? formatTon(atual.pesoKg) : '');
  const [valor, setValor] = useState(decimal(form.freteMotorista));
  const disponivel = saldoDisponivelKg(dados, freteId, carregamentoId);

  const texto = (chave: Exclude<keyof DadosCarregamento, 'pesoKg' | 'freteMotorista'>) => ({
    valor: form[chave],
    onChange: (novo: string) => setForm((f) => ({ ...f, [chave]: novo })),
  });

  return (
    <div className="erp-card erp-card-form">
      <Cabecalho
        titulo="Adicionar/Editar Carregamento"
        subtitulo="Preencha os dados do carregamento para cadastrar no sistema"
      />
      <form
        aria-label="Carregamento"
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({
            type: 'salvar-carregamento',
            freteId,
            id: carregamentoId,
            dados: {
              ...form,
              pesoKg: parseTon(peso) ?? 0,
              freteMotorista: toCents(Number(valor) || 0),
            },
          });
        }}
      >
        <Secao titulo="Informações Básicas">
          <Campo rotulo="Data da OC" tipo="date" obrigatorio {...texto('dataoc')} />
          <Campo rotulo="Placa" obrigatorio {...texto('placa')} />
          <Campo rotulo="Motorista" obrigatorio {...texto('motorista')} />
          <Campo rotulo="Tipo Veículo" obrigatorio {...texto('tipoVeiculo')} />
        </Secao>
        <Secao titulo="Dados do Carregamento">
          <Campo
            rotulo="Peso Carregado"
            obrigatorio
            valor={peso}
            dica={`Saldo disponível: ${formatTon(disponivel)} Ton`}
            onChange={(novo) => setPeso(limparPeso(novo))}
            onBlur={() => {
              const kg = parseTon(peso);
              setPeso(kg === null ? '' : formatTon(kg));
            }}
          />
          <Campo
            rotulo="Frete Motorista"
            tipo="number"
            obrigatorio
            valor={valor}
            onChange={setValor}
          />
          <Campo
            rotulo="Emissor"
            obrigatorio
            largo
            opcoes={[
              ['', 'Selecione o emissor'],
              ...EMISSORES.map((nome) => [nome, nome] as const),
            ]}
            {...texto('emissor')}
          />
        </Secao>
        <Secao titulo="Documentação">
          <Campo rotulo="Data Manifesto" tipo="date" {...texto('dataManifesto')} />
          <Campo rotulo="CTe" {...texto('cte')} />
          <Campo rotulo="Data Entrega" tipo="date" {...texto('dataEntrega')} />
          <Campo rotulo="NFe" {...texto('nfe')} />
        </Secao>
        <Secao titulo="Informações Adicionais">
          <Campo rotulo="Telefone" {...texto('telefone')} />
          <Campo rotulo="Observação" {...texto('observacao')} />
        </Secao>
        <Acoes
          salvar="Salvar Carregamento"
          voltar="Voltar para Lista de Carregamentos"
          onVoltar={() => dispatch({ type: 'ir', tela: { nome: 'carregamentos', freteId } })}
        />
      </form>
    </div>
  );
}

export function FormFrete(props: { dados: Dados; freteId?: number; dispatch: Dispatch<Acao> }) {
  const { dados, freteId, dispatch } = props;
  const atual = dados.fretes.find((f) => f.id === freteId);
  const [form, setForm] = useState<DadosFrete>(() => atual ?? FRETE_VAZIO);
  const [total, setTotal] = useState(atual ? formatTon(atual.liberadoKg) : '');
  const [empresa, setEmpresa] = useState(atual ? formatBRL(atual.freteEmpresa) : 'R$ ');
  const [motorista, setMotorista] = useState(atual ? formatBRL(atual.freteMotorista) : 'R$ ');
  const carregado = freteId === undefined ? 0 : carregadoKg(dados, freteId);

  const texto = (
    chave: Exclude<keyof DadosFrete, 'centro' | 'liberadoKg' | 'freteEmpresa' | 'freteMotorista'>,
  ) => ({
    valor: form[chave],
    onChange: (novo: string) => setForm((f) => ({ ...f, [chave]: novo })),
  });

  return (
    <div className="erp-card erp-card-form">
      <Cabecalho
        titulo="Adicionar/Editar Frete"
        subtitulo="Preencha os dados do frete para cadastrar no sistema"
      />
      <form
        aria-label="Frete"
        onSubmit={(e) => {
          e.preventDefault();
          dispatch({
            type: 'salvar-frete',
            id: freteId,
            dados: {
              ...form,
              liberadoKg: parseTon(total) ?? 0,
              freteEmpresa: parseReais(empresa),
              freteMotorista: parseReais(motorista),
            },
          });
        }}
      >
        <Secao titulo="Informações Básicas">
          <Campo rotulo="Data" tipo="date" obrigatorio {...texto('data')} />
          <Campo
            rotulo="Centro de Custo"
            obrigatorio
            valor={form.centro}
            opcoes={Object.entries(CENTROS)}
            onChange={(novo) => setForm((f) => ({ ...f, centro: novo as CentroCusto }))}
          />
          <Campo rotulo="Cliente" obrigatorio {...texto('cliente')} />
          <Campo rotulo="Representante" {...texto('representante')} />
        </Secao>
        <Secao titulo="Dados do Expedidor">
          <Campo rotulo="Expedidor (ARMAZEM)" largo {...texto('expedidor')} />
        </Secao>
        <Secao titulo="Dados do Destinatário">
          <Campo rotulo="CNPJ do Destinatário" {...texto('cnpj')} />
          <Campo rotulo="Inscrição Estadual do Destinatário" {...texto('ie')} />
          <Campo rotulo="Telefone do Destinatário" {...texto('telefone')} />
          <Campo rotulo="Destinatário" {...texto('destinatario')} />
          <Campo rotulo="Recebedor" largo {...texto('recebedor')} />
        </Secao>
        <Secao titulo="Destino e Localização">
          <Campo rotulo="Destino Final" obrigatorio {...texto('destino')} />
          <Campo rotulo="Estado" {...texto('estado')} />
          <Campo rotulo="Destino Troca (se houver)" largo {...texto('destinotroca')} />
        </Secao>
        <Secao titulo="Dados do Pedido">
          <Campo rotulo="Pedido" {...texto('pedido')} />
          <Campo rotulo="Produto" {...texto('produto')} />
          <Campo rotulo="Embalagem" largo {...texto('embalagem')} />
        </Secao>
        <Secao titulo="Quantidades e Valores">
          <Campo
            rotulo="Quantidade Total (Toneladas)"
            obrigatorio
            valor={total}
            dica="Ex: 37,000"
            onChange={(novo) => setTotal(limparPeso(novo))}
            onBlur={() => {
              const kg = parseTon(total);
              setTotal(kg === null ? '' : formatTon(kg));
            }}
          />
          <Campo rotulo="Total Já Carregado" valor={formatTon(carregado)} />
          <Campo
            rotulo="Saldo Disponível"
            largo
            valor={formatTon(Math.max(0, (parseTon(total) ?? 0) - carregado))}
          />
          <Campo rotulo="Frete Empresa" valor={empresa} onChange={setEmpresa} />
          <Campo rotulo="Frete Motorista" valor={motorista} onChange={setMotorista} />
        </Secao>
        <Secao titulo="Informações Adicionais">
          <Campo rotulo="Operação" {...texto('operacao')} />
          <Campo rotulo="Lote" {...texto('lote')} />
          <Campo rotulo="Localização" largo {...texto('localizacao')} />
          <Campo rotulo="Observação" largo {...texto('observacao')} />
        </Secao>
        <Acoes
          salvar="Salvar Frete"
          voltar="Voltar para Lista de Fretes"
          onVoltar={() => dispatch({ type: 'ir', tela: { nome: 'fretes' } })}
        />
      </form>
    </div>
  );
}
