import type { APIRoute } from 'astro';
import { auth } from '../../server/auth';

export const prerender = false;

export const POST: APIRoute = async ({ locals: { cookies }, redirect }) => {
  await auth.sair(cookies.ler('sessao'));
  cookies.apagar('sessao');
  cookies.apagar('csrf');
  return redirect('/admin/login/?aviso=saiu', 303);
};
