/** Regras do blog que valem no servidor e no editor. */
export const TEMAS = ['Programação', 'Carreira', 'Estudos'] as const;

export const LIMITES = { titulo: 120, resumo: 220, imagemUrl: 2000, imagemAlt: 200 } as const;

export interface CamposTexto {
  titulo: string;
  resumo: string;
  tema: string;
  imagemUrl: string;
  imagemAlt: string;
  /** Documento do editor (JSON do ProseMirror). */
  conteudo: unknown;
}

/** "Olá, Mundo!" → "ola-mundo". Pode voltar vazio, se o título não tiver letra nem número. */
export function gerarSlug(titulo: string): string {
  return titulo
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 80)
    .replace(/^-+|-+$/g, '');
}

/** Só https: em http o navegador barraria a imagem, e `javascript:` e `data:` não entram. */
export function urlDeImagem(valor: unknown): string | null {
  return typeof valor === 'string' && /^https:\/\/[^\s/]+\.[^\s]+$/i.test(valor) ? valor : null;
}

export function urlDeLink(valor: unknown): string | null {
  return typeof valor === 'string' && /^(https?:\/\/|mailto:|\/(?!\/)|#)\S*$/i.test(valor)
    ? valor
    : null;
}

export const dataPorExtenso = (data: Date): string =>
  new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'America/Sao_Paulo' }).format(
    data,
  );

/**
 * A busca informa a data em inglês ("April 30, 2025"). Lida ao meio-dia em UTC, cai no mesmo dia no
 * Brasil em qualquer fuso do servidor. O que não for data completa aparece igual.
 */
export function dataDaBusca(valor: string): string {
  const data = new Date(`${valor} 12:00 UTC`);
  return /\b(19|20)\d{2}\b/.test(valor) && !Number.isNaN(data.getTime())
    ? dataPorExtenso(data)
    : valor;
}
