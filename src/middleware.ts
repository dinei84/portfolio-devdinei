/** Porta de entrada das rotas do servidor. Página pronta (o site público) passa direto. */
import { createHash } from 'node:crypto';
import { defineMiddleware } from 'astro:middleware';
import { THEME_INIT_SCRIPT } from './lib/theme';

/** Únicas rotas do admin que abrem sem sessão. Rota nova nasce protegida. */
const SEM_SESSAO = new Set(['/admin/login', '/admin/verificar', '/admin/reenviar']);

const hashDoTema = createHash('sha256').update(THEME_INIT_SCRIPT).digest('base64');
const CSP = [
  "default-src 'none'",
  `script-src 'sha256-${hashDoTema}'`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data:",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "base-uri 'none'",
].join('; ');

export const onRequest = defineMiddleware(async (context, next) => {
  // routePattern é a rota que o Astro vai abrir: endereço escrito de outro jeito não engana.
  const rota = context.routePattern.replace(/(.)\/$/, '$1');
  if (context.isPrerendered || !/^\/admin(\/|$)/.test(rota)) return next();

  const [{ auth, seguro, PROXY_HOPS, SITE_URL }, { cofre }, csrf, { ipDoVisitante }] =
    await Promise.all([
      import('./server/auth'),
      import('./server/auth/cookies'),
      import('./server/auth/csrf'),
      import('./server/auth/rate-limit'),
    ]);
  const cookies = cofre(context.cookies, seguro);

  const responder = async (): Promise<Response> => {
    const { request, locals } = context;
    let semente = cookies.ler('csrf');

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      const recusar = () => new Response('Requisição recusada.', { status: 403 });
      if (!csrf.mesmaOrigem(request.headers, SITE_URL)) return recusar();
      const form = await request.formData().catch(() => null);
      if (!form || !csrf.csrfValido(auth.chaveCsrf, semente, form.get(csrf.CAMPO_CSRF)))
        return recusar();
      locals.form = form;
    }

    if (!semente) {
      semente = csrf.novaSementeCsrf();
      cookies.gravar('csrf', semente);
    }
    locals.csrf = csrf.tokenCsrf(auth.chaveCsrf, semente);
    locals.cookies = cookies;
    locals.ip = ipDoVisitante(
      context.clientAddress,
      request.headers.get('x-forwarded-for'),
      PROXY_HOPS,
    );

    const sessao = await auth.sessao(cookies.ler('sessao'));
    if (sessao) {
      locals.admin = sessao.admin;
      if (sessao.novoToken) cookies.gravar('sessao', sessao.novoToken);
      if (rota === '/admin/login' || rota === '/admin/verificar') {
        return context.redirect('/admin/', 303);
      }
    } else if (!SEM_SESSAO.has(rota)) {
      const venceu = cookies.ler('sessao') !== undefined;
      cookies.apagar('sessao');
      return context.redirect(venceu ? '/admin/login/?aviso=sessao' : '/admin/login/', 303);
    }
    return next();
  };

  const response = await responder();
  const { headers } = response;
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Robots-Tag', 'noindex, nofollow');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'same-origin');
  // Em desenvolvimento o Vite injeta scripts próprios, que a política barraria.
  if (!import.meta.env.DEV) headers.set('Content-Security-Policy', CSP);
  if (seguro) headers.set('Strict-Transport-Security', 'max-age=31536000');
  return response;
});
