import type { APIRoute } from 'astro';
import { blog } from '../../../../server/blog';
import { lerCampos } from '../../../../server/blog/service';

export const prerender = false;

/** Chamado pelo editor. Com `publicar=sim`, salva e coloca no ar. */
export const POST: APIRoute = async ({ params: { id = '' }, locals: { form } }) => {
  const campos = form && lerCampos(form);
  if (!campos) return Response.json({ tipo: 'invalido' }, { status: 400 });
  const salvo = await blog.salvar(id, Number(form.get('versao')) || 0, campos);
  if (salvo.tipo !== 'salvo') return Response.json(salvo, { status: 409 });
  if (form.get('publicar') !== 'sim') return Response.json(salvo);
  const publicado = await blog.publicar(id);
  return Response.json({ ...salvo, ...publicado });
};
