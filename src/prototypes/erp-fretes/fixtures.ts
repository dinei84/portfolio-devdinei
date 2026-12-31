import type { Carregamento, CentroCusto, Dados, DadosCarregamento, Frete } from './domain';

/** Data fixa do protótipo: a página é gerada no servidor e precisa sair igual no navegador. */
export const HOJE = '2025-08-18';

// Tudo aqui é inventado: empresas, cidades, placas, motoristas e telefones.
// data, centro, cliente, destino, UF, pedido, produto, embalagem, toneladas, frete empresa e motorista (R$/ton)
type LinhaFrete = [
  string,
  CentroCusto,
  string,
  string,
  string,
  string,
  string,
  string,
  number,
  number,
  number,
];
const FRETES: LinhaFrete[] = [
  [
    '2025-08-15',
    'fertilizante',
    'Agro Modelo',
    'Vila Aurora',
    'PR',
    '4512',
    'Ureia',
    'Big Bag',
    480,
    185,
    160,
  ],
  [
    '2025-08-14',
    'ferro',
    'Siderúrgica Exemplo',
    'Serra Clara',
    'SC',
    '4508',
    'Vergalhão',
    'Feixe',
    320,
    142,
    120,
  ],
  [
    '2025-08-12',
    'porto-sul',
    'Cooperativa Fictícia',
    'Campo Sereno',
    'RS',
    '4497',
    'KCl',
    'Granel',
    1200,
    210,
    182,
  ],
  [
    '2025-08-11',
    'porto-norte',
    'Adubos Alfa',
    'Lagoa Mansa',
    'PR',
    '4490',
    'MAP',
    'Granel',
    750,
    168,
    146,
  ],
  [
    '2025-08-08',
    'fertilizante',
    'Agro Modelo',
    'Vale Dourado',
    'SC',
    '4483',
    'NPK 04-14-08',
    'Big Bag',
    260,
    155,
    134,
  ],
  [
    '2025-08-06',
    'ferro',
    'Metal Demonstração',
    'Vila Aurora',
    'PR',
    '4476',
    'Bobina de aço',
    'Unidade',
    540,
    138,
    118,
  ],
  [
    '2025-08-04',
    'fertilizante',
    'Fazenda Ilustrativa',
    'Monte Sereno',
    'RS',
    '4470',
    'Ureia',
    'Sacaria',
    300,
    198,
    171,
  ],
  [
    '2025-08-01',
    'porto-sul',
    'Cooperativa Fictícia',
    'Serra Clara',
    'SC',
    '4461',
    'Sulfato de amônio',
    'Granel',
    420,
    149,
    128,
  ],
  [
    '2025-07-10',
    'fertilizante',
    'Adubos Alfa',
    'Campo Sereno',
    'RS',
    '4402',
    'MAP',
    'Big Bag',
    360,
    205,
    178,
  ],
  [
    '2025-07-02',
    'ferro',
    'Siderúrgica Exemplo',
    'Lagoa Mansa',
    'PR',
    '4388',
    'Vergalhão',
    'Feixe',
    180,
    160,
    137,
  ],
  [
    '2025-06-20',
    'porto-norte',
    'Agro Modelo',
    'Vale Dourado',
    'SC',
    '4351',
    'KCl',
    'Granel',
    600,
    152,
    131,
  ],
];

// Por frete: dia do carregamento, peso em kg, número do emissor e se já foi manifestado.
type LinhaCarga = [string, number, number, boolean];
const CARGAS: LinhaCarga[][] = [
  [
    ['2025-08-18', 37_000, 1, false],
    ['2025-08-18', 36_480, 3, false],
    ['2025-08-16', 48_900, 2, true],
    ['2025-08-15', 37_250, 1, true],
  ],
  [
    ['2025-08-18', 32_150, 4, false],
    ['2025-08-15', 31_900, 2, true],
    ['2025-08-14', 32_400, 4, true],
  ],
  [
    ['2025-08-18', 49_200, 2, false],
    ['2025-08-16', 48_750, 1, true],
    ['2025-08-14', 49_000, 2, true],
    ['2025-08-13', 37_300, 5, true],
    ['2025-08-13', 48_600, 1, true],
  ],
  [
    ['2025-08-16', 37_000, 3, false],
    ['2025-08-14', 36_900, 1, true],
    ['2025-08-12', 49_100, 3, true],
  ],
  [
    ['2025-08-15', 37_000, 5, true],
    ['2025-08-11', 36_700, 5, true],
  ],
  [
    ['2025-08-14', 32_000, 4, true],
    ['2025-08-08', 31_800, 2, true],
    ['2025-08-07', 32_300, 4, true],
  ],
  [
    ['2025-08-12', 37_000, 1, true],
    ['2025-08-06', 36_950, 3, true],
  ],
  [
    ['2025-08-09', 48_800, 2, true],
    ['2025-08-05', 49_000, 1, true],
  ],
  [
    ['2025-07-28', 37_100, 3, true],
    ['2025-07-15', 36_800, 1, true],
  ],
  [['2025-07-08', 32_000, 4, true]],
  [
    ['2025-07-22', 49_000, 2, true],
    ['2025-07-01', 48_700, 5, true],
    ['2025-06-24', 49_200, 2, true],
  ],
];

const dois = (n: number) => String(n).padStart(2, '0');

const fretes: Frete[] = FRETES.map((linha, i) => {
  const [data, centro, cliente, destino, estado, pedido, produto, embalagem, ton, emp, mot] = linha;
  return {
    id: i + 1,
    data,
    centro,
    cliente,
    representante: `Representante ${dois((i % 3) + 1)}`,
    expedidor: `Armazém ${dois((i % 4) + 1)}`,
    cnpj: '00.000.000/0000-00',
    ie: 'ISENTO',
    telefone: `(00) 00000-00${dois(i + 1)}`,
    destinatario: cliente,
    recebedor: `Unidade ${destino}`,
    destino,
    estado,
    destinotroca: '',
    pedido,
    produto,
    embalagem,
    liberadoKg: ton * 1000,
    freteEmpresa: emp * 100,
    freteMotorista: mot * 100,
    operacao: 'Venda',
    lote: `L-${pedido}`,
    localizacao: '',
    observacao: '',
  };
});

let ordem = 0;
const carregamentos: Carregamento[] = CARGAS.flatMap((cargas, i) =>
  cargas.map(([dataoc, pesoKg, emissor, manifestado]) => {
    ordem += 1;
    const n = dois(ordem);
    return {
      id: 100 + ordem,
      freteId: i + 1,
      dataoc,
      placa: `EXE-0A${n}`,
      motorista: `Motorista ${n}`,
      tipoVeiculo: pesoKg > 45_000 ? 'Bitrem' : pesoKg > 35_000 ? 'Carreta LS' : 'Carreta',
      pesoKg,
      freteMotorista: (FRETES[i]?.[10] ?? 0) * 100,
      emissor: `Usuario 0${emissor}`,
      dataManifesto: manifestado ? dataoc : '',
      cte: manifestado ? `80${n}` : '',
      dataEntrega: '',
      nfe: manifestado ? `120${n}` : '',
      telefone: `(00) 00000-01${n}`,
      observacao: '',
    };
  }),
);

export const DADOS_INICIAIS: Dados = { fretes, carregamentos };

/** O formulário novo já vem com um exemplo; falta só o peso. */
export function carregamentoExemplo(frete: Frete | undefined): DadosCarregamento {
  return {
    dataoc: HOJE,
    placa: 'EXE-0B01',
    motorista: 'Motorista Exemplo',
    tipoVeiculo: 'Carreta LS',
    pesoKg: 0,
    freteMotorista: frete?.freteMotorista ?? 0,
    emissor: 'Usuario 01',
    dataManifesto: '',
    cte: '',
    dataEntrega: '',
    nfe: '',
    telefone: '',
    observacao: '',
  };
}

export const FRETE_VAZIO: Omit<Frete, 'id'> = {
  data: HOJE,
  centro: 'fertilizante',
  cliente: '',
  representante: '',
  expedidor: '',
  cnpj: '',
  ie: '',
  telefone: '',
  destinatario: '',
  recebedor: '',
  destino: '',
  estado: '',
  destinotroca: '',
  pedido: '',
  produto: '',
  embalagem: '',
  liberadoKg: 0,
  freteEmpresa: 0,
  freteMotorista: 0,
  operacao: '',
  lote: '',
  localizacao: '',
  observacao: '',
};
