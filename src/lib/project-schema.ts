import { z } from 'astro/zod';

/**
 * Esquema de um projeto (card + página de case).
 * Os dados ficam em `src/data/projects/`; `parseProjects` valida tudo no build:
 * um case sem alguma seção obrigatória derruba o `npm run build`.
 */

const texto = z.string().trim().min(1, 'não pode ficar vazio');
const paragrafos = z.array(texto).min(1, 'precisa de ao menos 1 parágrafo');
const linkPublico = z.url().refine((url) => url.startsWith('https://'), 'use um link https://');

export const STATUS = ['producao', 'entregue', 'construcao'] as const;
export type ProjectStatus = (typeof STATUS)[number];

export const desafioSchema = z.object({
  titulo: texto,
  descricao: texto,
});

export const projectSchema = z.object({
  // Identificação e dados do card (RF1).
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'use kebab-case'),
  name: texto,
  /** Posição na grade e na navegação (CA-01). */
  ordem: z.number().int().positive(),
  type: texto,
  /** Uma ou duas frases para o card, o topo do case e a meta description. */
  resumo: texto.max(200, 'use até 200 caracteres'),
  /** "Experimente": passos curtos, no imperativo, que guiam o visitante no protótipo. */
  roteiro: z.array(texto.max(110, 'use até 110 caracteres')).length(3, 'são 3 passos'),
  /** Stack curta: aparece no card, no cabeçalho do case e na seção Stack. */
  stack: z.array(texto).min(1, 'a stack precisa de ao menos 1 item'),
  status: z.enum(STATUS),

  // Seções obrigatórias do case (RF2).
  problema: paragrafos,
  comoFunciona: paragrafos,
  /** Decisão técnica: 2 a 3 desafios. */
  desafios: z.array(desafioSchema).min(2, 'são 2 a 3 desafios').max(3, 'são 2 a 3 desafios'),
  /** Texto da seção Status, igual ao do relatório. */
  statusTexto: texto,

  /** Links públicos (T-17). Vazio até lá; sem link, o botão não aparece. */
  links: z
    .object({
      repositorio: linkPublico.optional(),
      demo: linkPublico.optional(),
    })
    .default({}),
});

export type ProjectInput = z.input<typeof projectSchema>;
export type Project = z.output<typeof projectSchema>;
export type Desafio = z.output<typeof desafioSchema>;

/** Só dá tipo ao objeto; a validação acontece em `parseProjects`. */
export function defineProject(input: ProjectInput): ProjectInput {
  return input;
}

/** Valida cada projeto, confere slugs e ordens únicos e devolve na ordem do CA-01. */
export function parseProjects(inputs: readonly unknown[]): Project[] {
  const projects = inputs.map((input, index) => {
    const result = projectSchema.safeParse(input);
    if (!result.success) {
      const slug =
        typeof input === 'object' && input !== null && 'slug' in input
          ? String((input as { slug: unknown }).slug)
          : `#${index + 1}`;
      const problems = result.error.issues
        .map((issue) => `  - ${issue.path.join('.') || '(raiz)'}: ${issue.message}`)
        .join('\n');
      throw new Error(`Projeto "${slug}" inválido:\n${problems}`);
    }
    return result.data;
  });

  for (const campo of ['slug', 'ordem'] as const) {
    const valores = projects.map((project) => project[campo]);
    const repetido = valores.find((valor, i) => valores.indexOf(valor) !== i);
    if (repetido !== undefined) {
      throw new Error(`Dois projetos usam ${campo} "${String(repetido)}".`);
    }
  }

  return [...projects].sort((a, b) => a.ordem - b.ordem);
}
