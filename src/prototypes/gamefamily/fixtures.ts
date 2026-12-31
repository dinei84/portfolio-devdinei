import type { Acervo, Dificuldade, Jogador, Palavra, Tema } from './domain';

/** Família inventada. O primeiro é quem visita a página, e é o anfitrião da sala. */
export const JOGADORES: readonly Omit<Jogador, 'pontos'>[] = [
  { id: 'visitante', nome: 'Visitante' },
  { id: 'bia', nome: 'Bia' },
  { id: 'beto', nome: 'Tio Beto' },
  { id: 'lourdes', nome: 'Vó Lourdes' },
];
export const VISITANTE = 'visitante';
export const DONA_DO_CELULAR = 'bia';

export const CODIGO_DA_SALA = 'B7LA';
/** Endereço reservado para documentação (RFC 5737): não leva a lugar nenhum. */
export const ENDERECO = '192.0.2.10:3000';

type Linha = [texto: string, chutes: [string, string, string]];
const lista = (tema: Tema, dificuldade: Dificuldade, linhas: Linha[]): Palavra[] =>
  linhas.map(([texto, chutes]) => ({ texto, tema, dificuldade, chutes }));

const DO_VISITANTE: Palavra[] = [
  ...lista('Animais', 'facil', [
    ['gato', ['cachorro', 'raposa', 'coelho']],
    ['tartaruga', ['caracol', 'besouro', 'pedra']],
    ['elefante', ['vaca', 'hipopótamo', 'rato']],
  ]),
  ...lista('Animais', 'media', [
    ['caranguejo', ['aranha', 'polvo', 'escorpião']],
    ['tucano', ['papagaio', 'galinha', 'pinguim']],
    ['camelo', ['cavalo', 'girafa', 'montanha']],
  ]),
  ...lista('Animais', 'dificil', [
    ['gafanhoto', ['formiga', 'grilo', 'lagarto']],
    ['beija-flor', ['abelha', 'borboleta', 'passarinho']],
    ['ornitorrinco', ['castor', 'pato', 'lontra']],
  ]),
  ...lista('Comidas', 'facil', [
    ['pizza', ['relógio', 'bolo', 'queijo']],
    ['abacaxi', ['coqueiro', 'milho', 'morango']],
    ['hambúrguer', ['sanduíche', 'panqueca', 'disco voador']],
  ]),
  ...lista('Comidas', 'media', [
    ['coxinha', ['gota', 'pera', 'cebola']],
    ['brigadeiro', ['bola', 'uva', 'ameixa']],
    ['sushi', ['pneu', 'tambor', 'rosquinha']],
  ]),
  ...lista('Comidas', 'dificil', [
    ['café da manhã', ['almoço', 'padaria', 'piquenique']],
    ['pé de moleque', ['tijolo', 'chocolate', 'biscoito']],
    ['água de coco', ['suco', 'abacate', 'praia']],
  ]),
  ...lista('Objetos', 'facil', [
    ['escada', ['trilho', 'cerca', 'grade']],
    ['tesoura', ['óculos', 'alicate', 'garfo']],
    ['relógio', ['pizza', 'roda', 'bússola']],
  ]),
  ...lista('Objetos', 'media', [
    ['lanterna', ['microfone', 'foguete', 'garrafa']],
    ['ventilador', ['flor', 'hélice', 'girassol']],
    ['cadeado', ['bolsa', 'mochila', 'cofre']],
  ]),
  ...lista('Objetos', 'dificil', [
    ['máquina de lavar', ['fogão', 'televisão', 'geladeira']],
    ['telescópio', ['canhão', 'luneta', 'câmera']],
    ['saca-rolhas', ['mola', 'chave', 'parafuso']],
  ]),
];

const DOS_PARENTES: Palavra[] = [
  ...lista('Animais', 'facil', [['peixe', ['baleia', 'submarino', 'tubarão']]]),
  ...lista('Animais', 'media', [['joaninha', ['tartaruga', 'besouro', 'melancia']]]),
  ...lista('Animais', 'dificil', [['porco-espinho', ['escova', 'rato', 'cacto']]]),
  ...lista('Comidas', 'facil', [['sorvete', ['cenoura', 'microfone', 'balão']]]),
  ...lista('Comidas', 'media', [['picolé', ['pirulito', 'espelho', 'escova']]]),
  ...lista('Comidas', 'dificil', [['ovo frito', ['nuvem', 'flor', 'sol']]]),
  ...lista('Objetos', 'facil', [['guarda-chuva', ['cogumelo', 'barraca', 'abajur']]]),
  ...lista('Objetos', 'media', [['âncora', ['anzol', 'flecha', 'cruz']]]),
  ...lista('Objetos', 'dificil', [['despertador', ['bola', 'rosto', 'rádio']]]),
];

export const ACERVO: Acervo = { doVisitante: DO_VISITANTE, dosParentes: DOS_PARENTES };
