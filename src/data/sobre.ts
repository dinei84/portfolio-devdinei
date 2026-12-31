/**
 * Página principal: quem é o Dinei. Só fatos do currículo dele, dos repositórios e do que ele
 * escreveu nos sites anteriores. Nada de nível em porcentagem nem de número sem medição.
 */
import type { ProjectSlug } from '../lib/projects';

export const HISTORIA = [
  'Meu primeiro repositório é de julho de 2023, feito em um curso de Git. Comecei pelo front-end, com HTML, CSS e JavaScript, e no caminho descobri que gosto tanto quanto do que acontece por trás da tela: regras de negócio, banco de dados e infraestrutura.',
  'Hoje trabalho como desenvolvedor full stack, atendendo clientes diretos, e curso Engenharia de Software na Estácio. Uma coisa puxa a outra: o que estudo vai para os sistemas, e os problemas dos sistemas me dizem o que estudar em seguida.',
] as const;

export const AGORA = [
  { rotulo: 'Trabalho', valor: 'Desenvolvedor full stack, com clientes diretos' },
  { rotulo: 'Formação', valor: 'Engenharia de Software na Estácio, em andamento' },
  { rotulo: 'Dia a dia', valor: 'Java com Spring Boot, TypeScript com Node.js e React' },
  { rotulo: 'Onde', valor: 'Santa Catarina, Brasil' },
] as const;

export interface Marco {
  ano: string;
  titulo: string;
  texto: string;
  projetos?: readonly ProjectSlug[];
}

export const TRAJETORIA: readonly Marco[] = [
  {
    ano: '2023',
    titulo: 'Os primeiros códigos',
    texto: 'Git, HTML e CSS, com exercícios e desafios publicados no GitHub desde o começo.',
  },
  {
    ano: '2024',
    titulo: 'Faculdade, JavaScript e Java',
    texto:
      'Os trabalhos da faculdade passam a dividir espaço com React, Node.js e projetos próprios. No segundo semestre começo a estudar Java.',
  },
  {
    ano: '2025',
    titulo: 'Os primeiros clientes',
    texto:
      'Um site institucional para a indústria Jafa e o sistema de fretes de uma transportadora. No mesmo ano, entro no Spring Boot.',
    projetos: ['erp-fretes'],
  },
  {
    ano: '2026',
    titulo: 'Produtos completos',
    texto:
      'Do banco de dados à tela: um PDV para lanchonetes, a consignação de uma editora, um app de audiobook com IA e jogos em tempo real.',
    projetos: ['dipdv', 'livraria-missional', 'audiobook', 'gamefamily'],
  },
];

export interface Area {
  area: string;
  oQueFaco: string;
  tecnologias: readonly string[];
  projetos: readonly ProjectSlug[];
}

/** Cada tecnologia listada está no código de pelo menos um dos projetos da linha. */
export const STACK: readonly Area[] = [
  {
    area: 'Back-end',
    oQueFaco: 'APIs REST, regras de negócio, autenticação e tempo real.',
    tecnologias: ['Java 21', 'Spring Boot', 'Spring Security', 'Node.js', 'Express', 'Fastify'],
    projetos: ['dipdv', 'livraria-missional', 'gamefamily'],
  },
  {
    area: 'Front-end',
    oQueFaco: 'Interfaces responsivas e acessíveis, do balcão da loja ao celular.',
    tecnologias: ['TypeScript', 'JavaScript', 'React', 'Next.js', 'Tailwind CSS', 'HTML e CSS'],
    projetos: ['dipdv', 'livraria-missional', 'gamefamily'],
  },
  {
    area: 'Dados',
    oQueFaco: 'Modelagem, migrações versionadas e separação dos dados de cada loja.',
    tecnologias: ['PostgreSQL', 'JPA / Hibernate', 'Flyway', 'Prisma', 'SQLite'],
    projetos: ['dipdv', 'livraria-missional', 'audiobook'],
  },
  {
    area: 'Testes e ambiente',
    oQueFaco: 'Testes de regra, de integração e de ponta a ponta, em ambiente reproduzível.',
    tecnologias: ['Testcontainers', 'Jest', 'Vitest', 'Playwright', 'Docker', 'Git'],
    projetos: ['dipdv', 'livraria-missional', 'gamefamily'],
  },
  {
    area: 'IA',
    oQueFaco: 'IA dentro do produto, com OCR e voz, e agentes no processo de desenvolvimento.',
    tecnologias: ['Python', 'FastAPI', 'Tesseract OCR', 'Kokoro TTS'],
    projetos: ['audiobook'],
  },
];

/** Contato básico, sem projeto do portfólio que sirva de prova. */
export const TAMBEM = 'Também tenho contato com MySQL e Angular, em nível básico.';
