// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { findExternalLoads, isExternalUrl, srcsetUrls } from './external-loads.mjs';

const blocked = {
  'script de rastreador': '<script src="https://www.googletagmanager.com/gtag/js"></script>',
  'script sem esquema': '<script src="//cdn.example.com/a.js"></script>',
  'fonte de CDN via link':
    '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter">',
  preconnect: '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  'imagem externa': '<img src="https://example.com/a.png" alt="">',
  'srcset com um candidato externo':
    '<img src="/a.png" srcset="/a.png 1x, https://cdn.example.com/a@2x.png 2x" alt="">',
  'srcset em <source>': '<picture><source srcset="https://cdn.example.com/a.avif"></picture>',
  'imagesrcset no preload':
    '<link rel="preload" as="image" href="/a.png" imagesrcset="//cdn.example.com/a.png 2x">',
  'poster de vídeo': '<video poster="https://cdn.example.com/capa.jpg"></video>',
  'form action externo': '<form action="https://forms.example.com/enviar" method="post"></form>',
  'meta refresh externo': '<meta http-equiv="refresh" content="0; url=https://example.com/">',
  'meta refresh com aspas': `<meta http-equiv="Refresh" content="5;URL='//example.com/'">`,
  'base externo': '<base href="https://cdn.example.com/">',
  'iframe externo': '<iframe src="https://www.youtube.com/embed/x"></iframe>',
  'CSS @import': '<style>@import url("https://fonts.googleapis.com/css2?family=Inter");</style>',
  'CSS url()': '<style>@font-face{src:url(https://fonts.gstatic.com/x.woff2)}</style>',
  'JS import empacotado':
    '<script type="module">import"https://www.googletagmanager.com/gtag/js";</script>',
  'fetch para API': '<script>fetch("https://api.example.com/track")</script>',
};

const allowed = {
  'fonte local pré-carregada':
    '<link rel="preload" href="/_astro/inter-latin-wght-normal.B-_oQOMI.woff2" as="font" type="font/woff2" crossorigin>',
  'CSS local do Astro': '<link rel="stylesheet" href="/_astro/Layout.CasBtR1b.css">',
  'favicon local': '<link rel="icon" href="/favicon.svg">',
  'canonical (metadado, não baixa)': '<link rel="canonical" href="https://dinei84.github.io/x/">',
  'link comum para repositório': '<a href="https://github.com/dinei84/gametime">repositório</a>',
  'srcset local': '<img src="/a.png" srcset="/a.png 1x, /a@2x.png 2x" alt="">',
  'poster local': '<video poster="/capa.jpg"></video>',
  'form local': '<form action="/busca"></form>',
  'meta refresh local': '<meta http-equiv="refresh" content="0; url=/cases/dipdv/">',
  'imagem em data:': '<img src="data:image/png;base64,AAAA" alt="">',
  'SVG com xmlns': '<svg xmlns="http://www.w3.org/2000/svg"><path d="M0 0"/></svg>',
};

describe('findExternalLoads: bloqueia recurso de outro domínio', () => {
  for (const [name, html] of Object.entries(blocked)) {
    it(name, () => {
      expect(findExternalLoads(html)).not.toEqual([]);
    });
  }
});

describe('findExternalLoads: aceita recurso local e metadados', () => {
  for (const [name, html] of Object.entries(allowed)) {
    it(name, () => {
      expect(findExternalLoads(html)).toEqual([]);
    });
  }

  it('fontes locais no CSS gerado pelo Vite', () => {
    const css =
      "@font-face{font-family:'Inter Variable';src:url(/_astro/inter-latin-wght-normal.B-_oQOMI.woff2) format('woff2-variations')}";
    expect(findExternalLoads(css, { html: false })).toEqual([]);
  });
});

describe('auxiliares', () => {
  it('isExternalUrl', () => {
    expect(isExternalUrl('https://a.com/x')).toBe(true);
    expect(isExternalUrl('//a.com/x')).toBe(true);
    expect(isExternalUrl(' "https://a.com" ')).toBe(true);
    expect(isExternalUrl('/_astro/a.woff2')).toBe(false);
    expect(isExternalUrl('./files/a.woff2')).toBe(false);
    expect(isExternalUrl('data:image/png;base64,AA')).toBe(false);
  });

  it('srcsetUrls', () => {
    expect(srcsetUrls('/a.png 1x, https://b.com/c.png 2x')).toEqual([
      '/a.png',
      'https://b.com/c.png',
    ]);
  });
});
