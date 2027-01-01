// @ts-check
import { defineConfig, envField } from 'astro/config';

import node from '@astrojs/node';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const secreto = /** @type {const} */ ({ context: 'server', access: 'secret' });

// https://astro.build/config
export default defineConfig({
  integrations: [react()],

  // O site continua estático. Só as rotas com `prerender = false` (/admin) usam o servidor.
  // O padrão do adaptador é 1 GB. Sem sessão, o middleware limita ainda mais (16 KB).
  adapter: node({ mode: 'standalone', bodySizeLimit: 512 * 1024 }),

  // Lidos quando o servidor roda, nunca gravados no build. Ver .env.example.
  env: {
    schema: {
      SITE_URL: envField.string({ ...secreto, url: true }),
      AUTH_SECRET: envField.string({ ...secreto, min: 32 }),
      DATABASE_URL: envField.string({ ...secreto }),
      SMTP_URL: envField.string({ ...secreto, optional: true }),
      MAIL_FROM: envField.string({ ...secreto, optional: true }),
      ANTHROPIC_API_KEY: envField.string({ ...secreto, optional: true }),
      PROXY_HOPS: envField.number({ ...secreto, default: 0, int: true, min: 0 }),
    },
  },

  vite: {
    plugins: [tailwindcss()],
    build: {
      // A política do painel só aceita script em arquivo; o Astro embutiria este, que é pequeno.
      assetsInlineLimit: (arquivo) => (arquivo.includes('EsperaBusca') ? false : undefined),
    },
  },
});
