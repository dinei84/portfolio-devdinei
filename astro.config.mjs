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
  // Formulário de login é pequeno: 16 KB bastam (o padrão do adaptador é 1 GB).
  adapter: node({ mode: 'standalone', bodySizeLimit: 16 * 1024 }),

  // Lidos quando o servidor roda, nunca gravados no build. Ver .env.example.
  env: {
    schema: {
      SITE_URL: envField.string({ ...secreto, url: true }),
      AUTH_SECRET: envField.string({ ...secreto, min: 32 }),
      DATABASE_URL: envField.string({ ...secreto }),
      SMTP_URL: envField.string({ ...secreto, optional: true }),
      MAIL_FROM: envField.string({ ...secreto, optional: true }),
      PROXY_HOPS: envField.number({ ...secreto, default: 0, int: true, min: 0 }),
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },
});
