/**
 * Aviso de cada protótipo (SPEC §5.2): única fonte de tipo e link de todos os projetos.
 * `publico` exige a URL do repositório; `privado` não aceita URL (CA-11), é erro de tipo.
 */
export type AvisoPrototipo =
  { tipo: 'publico'; url: `https://github.com/${string}` } | { tipo: 'privado'; url?: never };

type PrototipoSlug =
  'dipdv' | 'livraria-missional' | 'audiobook' | 'game-time' | 'erp-fretes' | 'gamefamily';

export const AVISOS_PROTOTIPO: Readonly<Record<PrototipoSlug, AvisoPrototipo>> = {
  dipdv: { tipo: 'privado' },
  'livraria-missional': { tipo: 'privado' },
  gamefamily: { tipo: 'publico', url: 'https://github.com/dinei84/gamefamily' },
  audiobook: { tipo: 'publico', url: 'https://github.com/dinei84/listening' },
  'game-time': { tipo: 'publico', url: 'https://github.com/dinei84/gametime' },
  'erp-fretes': { tipo: 'publico', url: 'https://github.com/dinei84/SistemaERPClientes' },
};

/** Aviso do slug. Projeto sem aviso cadastrado derruba o build. */
export function avisoDoPrototipo(slug: string): AvisoPrototipo {
  if (!Object.hasOwn(AVISOS_PROTOTIPO, slug)) {
    throw new Error(`Protótipo "${slug}" sem aviso em src/data/prototype-notices.ts.`);
  }
  return AVISOS_PROTOTIPO[slug as PrototipoSlug];
}
