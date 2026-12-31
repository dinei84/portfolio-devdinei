import type { APIRoute } from 'astro';
import { blog } from '../../../server/blog';
import { ideias } from '../../../server/ideias';
import { lerAssuntos } from '../../../server/ideias/service';

export const prerender = false;

const PAGINA = '/admin/ideias/';

export const POST: APIRoute = async ({ locals: { form }, redirect }) => {
  const acao = form?.get('acao');
  const id = String(form?.get('id') ?? '');
  if (acao === 'assuntos' || acao === 'buscar') {
    await ideias.salvarAssuntos(lerAssuntos(form?.get('assuntos')));
    if (acao === 'assuntos') return redirect(`${PAGINA}?aviso=salvo`, 303);
    const { tipo } = await ideias.iniciar();
    const semAviso = tipo === 'iniciada' || tipo === 'rodando';
    return redirect(semAviso ? PAGINA : `${PAGINA}?aviso=${tipo}`, 303);
  }
  if (acao === 'descartar') await ideias.descartar(id);
  if (acao === 'escrever') {
    const texto = await ideias.escrever(id, blog.criarComFonte);
    if (texto) return redirect(`/admin/textos/${texto}/`, 303);
  }
  return redirect(PAGINA, 303);
};
