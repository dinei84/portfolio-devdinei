import type { APIRoute } from 'astro';
import { blog } from '../../../../server/blog';

export const prerender = false;

export const POST: APIRoute = async ({ params: { id = '' }, locals: { form }, redirect }) => {
  const acao = form?.get('acao');
  if (acao === 'tirar') await blog.tirarDoAr(id);
  if (acao === 'excluir') await blog.excluir(id);
  return redirect('/admin/', 303);
};
