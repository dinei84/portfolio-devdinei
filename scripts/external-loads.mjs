// Regras do verify-dist: encontra recursos que o navegador baixaria de outro domínio.
// Caminhos locais (/_astro/..., ./files/..., data:) passam; URL absoluta (https://, //) não.

/** URL que aponta para outro domínio: com esquema de rede ou começando com //. */
export function isExternalUrl(value) {
  const url = value.trim().replace(/^["']|["']$/g, '');
  return /^(?:(?:https?|wss?|ftp):)?\/\//i.test(url);
}

/** Candidatos de srcset: "a.webp 1x, https://cdn/b.webp 2x" → ["a.webp", "https://cdn/b.webp"]. */
export function srcsetUrls(value) {
  return value
    .split(',')
    .map((candidate) => candidate.trim().split(/\s+/)[0] ?? '')
    .filter(Boolean);
}

// <link> só baixa algo com estes rel; canonical, alternate e me são metadados.
const LOADING_LINK_REL =
  /\b(?:stylesheet|preload|modulepreload|prefetch|preconnect|dns-prefetch|prerender|icon|apple-touch-icon|manifest)\b/i;

// Atributos que baixam o recurso em qualquer elemento.
const LOADING_ATTRS = new Set(['src', 'poster', 'data', 'background', 'formaction']);
const SRCSET_ATTRS = new Set(['srcset', 'imagesrcset']);

const TAG = /<([a-z][\w-]*)\b((?:[^>"']|"[^"]*"|'[^']*')*)>/gi;
const ATTR = /([^\s=/"'>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;

function parseAttrs(source) {
  const attrs = new Map();
  for (const match of source.matchAll(ATTR)) {
    const name = match[1]?.toLowerCase();
    if (name) attrs.set(name, match[2] ?? match[3] ?? match[4] ?? '');
  }
  return attrs;
}

function findInTags(text) {
  const found = [];
  for (const [tag, rawName, rawAttrs = ''] of text.matchAll(TAG)) {
    const name = rawName.toLowerCase();
    const attrs = parseAttrs(rawAttrs);

    for (const [attr, value] of attrs) {
      if (LOADING_ATTRS.has(attr) && isExternalUrl(value)) found.push(tag);
      if (SRCSET_ATTRS.has(attr) && srcsetUrls(value).some(isExternalUrl)) found.push(tag);
    }

    const href = attrs.get('href');
    if (
      name === 'link' &&
      href &&
      isExternalUrl(href) &&
      LOADING_LINK_REL.test(attrs.get('rel') ?? '')
    ) {
      found.push(tag);
    }
    if (name === 'base' && href && isExternalUrl(href)) found.push(tag);

    const action = attrs.get('action');
    if (name === 'form' && action && isExternalUrl(action)) found.push(tag);

    if (name === 'meta' && (attrs.get('http-equiv') ?? '').toLowerCase() === 'refresh') {
      const target = /\burl\s*=\s*(.+)$/i.exec(attrs.get('content') ?? '')?.[1];
      if (target && isExternalUrl(target)) found.push(tag);
    }
  }
  return found;
}

const REMOTE = String.raw`["'\x60]?(?:(?:https?|wss?):)?\/\/`;

// CSS e JS (inclusive dentro do HTML): imports, url() e chamadas de rede.
const TEXT_PATTERNS = [
  new RegExp(String.raw`@import\s+(?:url\()?\s*${REMOTE}`, 'gi'),
  new RegExp(String.raw`url\(\s*${REMOTE}`, 'gi'),
  new RegExp(String.raw`\bimport\s*\(?\s*["'\x60](?:https?:)?\/\/`, 'gi'),
  new RegExp(String.raw`\bfrom\s*["'\x60](?:https?:)?\/\/`, 'gi'),
  new RegExp(
    String.raw`\b(?:fetch|sendBeacon|importScripts|WebSocket|EventSource)\s*\(\s*${REMOTE}`,
    'gi',
  ),
];

/** Lista os trechos que carregariam algo de outro domínio. Vazia = arquivo limpo. */
export function findExternalLoads(text, { html = true } = {}) {
  const found = html ? findInTags(text) : [];
  for (const pattern of TEXT_PATTERNS) {
    for (const match of text.matchAll(pattern)) found.push(match[0]);
  }
  return found;
}
